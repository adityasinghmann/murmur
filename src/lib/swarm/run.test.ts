import { simulateReadableStream } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { model } from "./models";
import { runText } from "./run";

// A short silence limit so the stalled-model case runs quickly.
vi.hoisted(() => {
  process.env.MURMUR_ATTEMPT_TIMEOUT_MS = "100";
});
vi.mock("./models", () => ({ chainFor: async () => ["first", "second"], model: vi.fn() }));
vi.mock("./rateLimit", () => ({
  enforceRateLimit: vi.fn(),
  rateLimitKey: () => "key",
  MODEL_RATE_LIMIT: {},
}));

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};
const words = (...list: string[]) => [
  { type: "text-start", id: "1" },
  ...list.map((delta) => ({ type: "text-delta", id: "1", delta })),
];
const finish = (reason: string) => ({ type: "finish", finishReason: { unified: reason }, usage });
const complete = [...words("full ", "answer"), { type: "text-end", id: "1" }, finish("stop")];

function mockModel(chunks: unknown[], chunkDelayInMs = 0) {
  return new MockLanguageModelV3({
    doStream: async () => ({
      stream: simulateReadableStream({ chunks: chunks as never[], chunkDelayInMs }),
    }),
  });
}

/** A model that sends part of an answer and then goes silent. */
function stalledModel() {
  return new MockLanguageModelV3({
    doStream: async ({ abortSignal }) => ({
      stream: new ReadableStream({
        start(controller) {
          for (const chunk of words("half ")) controller.enqueue(chunk as never);
          abortSignal?.addEventListener("abort", () => controller.error(abortSignal.reason));
        },
      }),
    }),
  });
}

async function run() {
  let shown = "";
  const result = await runText("worker", {
    system: "s",
    prompt: "p",
    onDelta: (d) => (shown += d),
    onRestart: () => (shown = ""),
  });
  return { ...result, shown };
}

const useModels = (first: MockLanguageModelV3, second = mockModel(complete)) =>
  vi.mocked(model).mockImplementation((id) => (id === "first" ? first : second) as never);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("runText", () => {
  it.each([
    ["hits its token limit", () => mockModel([...words("half "), finish("length")])],
    ["errors partway", () => mockModel([...words("half "), { type: "error", error: new Error("boom") }])],
    ["stops responding", stalledModel],
  ])("discards a partial answer when the model %s", async (_name, first) => {
    useModels(first());

    expect(await run()).toEqual({ text: "full answer", shown: "full answer", modelId: "second" });
  });

  it("does not cut off a model that is slow but still sending", async () => {
    // Total time is well over the 100ms silence limit; each gap is under it.
    useModels(mockModel(complete, 40));

    expect(await run()).toMatchObject({ text: "full answer", modelId: "first" });
  });

  it("fails rather than returning a cut-off answer when every model is cut off", async () => {
    const cut = () => mockModel([...words("half "), finish("length")]);
    useModels(cut(), cut());

    await expect(run()).rejects.toThrow("All models failed");
  });
});
