import { generateObject, streamObject, streamText } from "ai";
import type { z } from "zod";
import { chainFor, model, type Role } from "./models";
import { enforceRateLimit, MODEL_RATE_LIMIT, rateLimitKey } from "./rateLimit";

// Per-attempt wall-clock budget for structured calls. For streamed text it is the
// longest a model may go silent, so a slow but active model is not cut off.
const TIMEOUT_MS = Number(process.env.MURMUR_ATTEMPT_TIMEOUT_MS ?? 40000);
// Upper bound on one streamed attempt, however active it is.
const MAX_STREAM_MS = Number(process.env.MURMUR_MAX_STREAM_MS ?? 90000);

class AllModelsFailed extends Error {
  constructor(role: string, last: unknown) {
    super(`All models failed for ${role}: ${(last as Error)?.message ?? last}`);
  }
}

/**
 * Stream plain text, moving to the next model if one fails. Only complete answers are
 * returned: the SDK ends the stream quietly on timeouts, provider errors and token
 * limits, so each of those is checked for explicitly.
 */
export async function runText(
  role: Role,
  opts: {
    system: string;
    prompt: string;
    onDelta: (d: string) => void;
    /** Called when partial text already sent to onDelta must be thrown away. */
    onRestart?: () => void;
  },
): Promise<{ text: string; modelId: string }> {
  const chain = await chainFor(role);
  let last: unknown;
  for (const id of chain) {
    let text = "";
    const silence = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const restartTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => silence.abort(), TIMEOUT_MS);
    };
    try {
      await enforceRateLimit({
        key: rateLimitKey("model", `${role}:${id}`),
        ...MODEL_RATE_LIMIT,
      });
      restartTimer();
      const res = streamText({
        model: model(id),
        system: opts.system,
        prompt: opts.prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.any([silence.signal, AbortSignal.timeout(MAX_STREAM_MS)]),
      });
      let finished = false;
      for await (const part of res.fullStream) {
        restartTimer();
        if (part.type === "text-delta") {
          text += part.text;
          opts.onDelta(part.text);
        } else if (part.type === "error") {
          throw part.error;
        } else if (part.type === "finish") {
          if (part.finishReason === "length" || part.finishReason === "error") {
            throw new Error(`response cut off (${part.finishReason})`);
          }
          finished = true;
        }
      }
      if (!finished) throw new Error("response timed out before it finished");
      if (!text.trim()) throw new Error("empty completion");
      return { text, modelId: id };
    } catch (e) {
      last = e;
      if (text) opts.onRestart?.();
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AllModelsFailed(role, last);
}

/** Stream a structured object (used by the planner), walking the chain on failure. */
export async function runObject<T>(
  role: Role,
  opts: { schema: z.ZodType<T>; system: string; prompt: string; onPartial?: (o: Partial<T>) => void },
): Promise<{ object: T; modelId: string }> {
  const chain = await chainFor(role);
  let last: unknown;
  for (const id of chain) {
    try {
      await enforceRateLimit({
        key: rateLimitKey("model", `${role}:${id}`),
        ...MODEL_RATE_LIMIT,
      });
      const res = streamObject({
        model: model(id),
        schema: opts.schema,
        system: opts.system,
        prompt: opts.prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (opts.onPartial) {
        for await (const partial of res.partialObjectStream) opts.onPartial(partial as Partial<T>);
      }
      return { object: (await res.object) as T, modelId: id };
    } catch (e) {
      last = e;
    }
  }
  throw new AllModelsFailed(role, last);
}

/** Non-streaming structured object (used by the validator), walking the chain on failure. */
export async function genObject<T>(
  role: Role,
  opts: { schema: z.ZodType<T>; system: string; prompt: string },
): Promise<{ object: T; modelId: string }> {
  const chain = await chainFor(role);
  let last: unknown;
  for (const id of chain) {
    try {
      await enforceRateLimit({
        key: rateLimitKey("model", `${role}:${id}`),
        ...MODEL_RATE_LIMIT,
      });
      const { object } = await generateObject({
        model: model(id),
        schema: opts.schema,
        system: opts.system,
        prompt: opts.prompt,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return { object: object as T, modelId: id };
    } catch (e) {
      last = e;
    }
  }
  throw new AllModelsFailed(role, last);
}
