import { z } from "zod";
import { genObject } from "./run";
import type { SwarmTask } from "./types";

// Structured verdict schema: the validator must return a score, boolean
// approval, and actionable feedback instead of free-form text.
const schema = z.object({
  score: z.number().min(0).max(10).describe("Quality of the output against the brief, 0-10."),
  approved: z.boolean().describe("True if the output fully satisfies the brief."),
  feedback: z
    .string()
    .describe("If not approved, specific, actionable fixes. If approved, a one-line note."),
});

const SYSTEM = `You are the Validator agent — the swarm's quality gate. Judge whether a
worker's output actually fulfills its brief: correctness, completeness, specificity,
and usefulness. Be strict but fair. Approve only genuinely solid work (score >= 7).
If rejecting, give concrete, actionable feedback the worker can apply in one revision.
Workers are limited to about 200 words, so do not reject work merely for being brief.`;

export interface Verdict {
  /** False when no validator model could be reached, so nothing was judged. */
  reviewed: boolean;
  approved: boolean;
  score: number | null;
  feedback: string;
}

export async function validate(task: SwarmTask, output: string): Promise<Verdict> {
  try {
    // The validator judges the worker output against the original task brief,
    // not against the final user goal. This keeps validation scoped and concrete.
    const { object } = await genObject("validator", {
      schema,
      system: SYSTEM,
      prompt: `Brief:\nTask "${task.title}": ${task.brief}\n\nWorker output:\n${output}`,
    });
    return {
      reviewed: true,
      // Code-level guardrail: approval requires both the model's boolean and
      // a minimum score. This prevents "approved: true, score: 4" from passing.
      approved: object.approved && object.score >= 7,
      score: object.score,
      feedback: object.feedback,
    };
  } catch {
    // If every validator model is unavailable, don't block the run, but never
    // report the work as approved: it is passed through marked as unreviewed.
    return {
      reviewed: false,
      approved: false,
      score: null,
      feedback: "Not reviewed: no validator model was available.",
    };
  }
}
