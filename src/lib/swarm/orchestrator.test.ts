import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventBus } from "./bus";
import { runSwarm } from "./orchestrator";
import { plan } from "./planner";
import { runText } from "./run";
import type { SwarmEvent, SwarmTask } from "./types";
import { validate } from "./validator";
import { runWorker } from "./worker";

// Models, Redis and Kafka are all replaced, so these tests only exercise scheduling.
vi.mock("./bus", () => ({ EventBus: class {} }));
vi.mock("./planner", () => ({ plan: vi.fn() }));
vi.mock("./worker", () => ({ runWorker: vi.fn() }));
vi.mock("./validator", () => ({ validate: vi.fn() }));
vi.mock("./run", () => ({ runText: vi.fn() }));

const task = (id: string, dependsOn: string[] = []): SwarmTask => ({
  id,
  type: "researcher",
  title: `Task ${id}`,
  brief: "brief",
  dependsOn,
});

const approved = { reviewed: true, approved: true, score: 9, feedback: "good" };

async function run(tasks: SwarmTask[]) {
  vi.mocked(plan).mockResolvedValue({ goal: "g", summary: "s", synthesisBrief: "b", tasks });
  const events: SwarmEvent[] = [];
  const close = vi.fn();
  await runSwarm("g", { emit: (e: SwarmEvent) => events.push(e), close } as unknown as EventBus);
  return { events, close };
}

const workerTaskIds = () => vi.mocked(runWorker).mock.calls.map(([, t]) => t.id);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(runWorker).mockImplementation(async (_agent, t) => `output of ${t.id}`);
  vi.mocked(validate).mockResolvedValue(approved);
  vi.mocked(runText).mockResolvedValue({ text: "final", modelId: "m" });
});

describe("runSwarm", () => {
  it("runs a task only after its dependencies, passing their output along", async () => {
    await run([task("c", ["a", "b"]), task("a"), task("b")]);

    expect(workerTaskIds()).toEqual(["a", "b", "c"]);
    expect(vi.mocked(runWorker).mock.calls[2][2]).toEqual([
      { title: "Task a", output: "output of a" },
      { title: "Task b", output: "output of b" },
    ]);
  });

  it("starts independent tasks without waiting for each other", async () => {
    let running = 0;
    let peak = 0;
    vi.mocked(runWorker).mockImplementation(async () => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return "ok";
    });

    await run([task("a"), task("b"), task("c")]);

    expect(peak).toBe(3);
  });

  it("revises once with the validator's feedback when work is rejected", async () => {
    vi.mocked(validate)
      .mockResolvedValueOnce({ reviewed: true, approved: false, score: 4, feedback: "add detail" })
      .mockResolvedValue(approved);

    await run([task("a")]);

    expect(runWorker).toHaveBeenCalledTimes(2);
    expect(vi.mocked(runWorker).mock.calls[1][4]).toBe("add detail");
  });

  it("does not revise when no validator was available", async () => {
    vi.mocked(validate).mockResolvedValue({
      reviewed: false,
      approved: false,
      score: null,
      feedback: "Not reviewed",
    });

    const { events } = await run([task("a")]);

    expect(runWorker).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual(expect.objectContaining({ kind: "validate.result", reviewed: false }));
  });

  it("skips dependents of a failed task and tells the synthesizer what is missing", async () => {
    vi.mocked(runWorker).mockImplementation(async (_agent, t) => {
      if (t.id === "a") throw new Error("model down");
      return `output of ${t.id}`;
    });

    const { close } = await run([task("a"), task("b", ["a"]), task("c", ["b"]), task("d")]);

    expect(workerTaskIds()).toEqual(["a", "d"]);
    const { prompt } = vi.mocked(runText).mock.calls[0][1];
    expect(prompt).toContain("output of d");
    expect(prompt).toMatch(/could not be produced[\s\S]*Task a[\s\S]*Task b[\s\S]*Task c/);
    expect(close).toHaveBeenCalledWith("completed");
  });

  it("fails the run instead of synthesizing when every task fails", async () => {
    vi.mocked(runWorker).mockRejectedValue(new Error("model down"));

    const { events, close } = await run([task("a")]);

    expect(runText).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith("failed");
    expect(events.some((e) => e.kind === "run.done")).toBe(false);
  });
});
