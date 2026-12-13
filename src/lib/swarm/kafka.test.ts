import { afterEach, describe, expect, it, vi } from "vitest";
import { pingKafka, publishSwarmEvent } from "./kafka";

afterEach(() => vi.unstubAllEnvs());

describe("without KAFKA_BROKERS", () => {
  it("skips Kafka instead of failing the run", async () => {
    vi.stubEnv("KAFKA_BROKERS", "");

    await expect(pingKafka()).resolves.toBeUndefined();
    await expect(
      publishSwarmEvent({
        version: 1,
        id: "r:1",
        runId: "r",
        sequence: 1,
        occurredAt: 0,
        event: { kind: "plan.start" },
      }),
    ).resolves.toBeUndefined();
  });
});
