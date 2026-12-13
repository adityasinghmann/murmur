import { describe, expect, it, vi } from "vitest";
import { genObject } from "./run";
import { validate } from "./validator";

vi.mock("./run", () => ({ genObject: vi.fn() }));

const task = { id: "a", type: "writer" as const, title: "t", brief: "b", dependsOn: [] };

describe("validate", () => {
  it("rejects a low score even if the model says approved", async () => {
    vi.mocked(genObject).mockResolvedValue({
      object: { approved: true, score: 4, feedback: "weak" },
      modelId: "m",
    });

    expect(await validate(task, "output")).toMatchObject({ reviewed: true, approved: false, score: 4 });
  });

  it("never reports unreviewed work as approved", async () => {
    vi.mocked(genObject).mockRejectedValue(new Error("all models failed"));

    expect(await validate(task, "output")).toMatchObject({ reviewed: false, approved: false, score: null });
  });
});
