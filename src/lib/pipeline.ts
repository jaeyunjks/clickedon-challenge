import { extractJson } from "./extract-json";
import { mockStream, type MockBehavior, type MockState } from "./anthropic-mock";

export interface GenerateInput {
  /** Drives the mock streaming client (see anthropic-mock.ts). */
  behavior: MockBehavior;
  /** Hands the finished draft to the next pipeline stage. May reject. */
  advanceToNextStage: () => Promise<void>;
  /** Returns true once the draft passes review. Scripted by callers/tests. */
  reviewPasses: (attempt: number) => boolean;
}

export interface GenerateResult {
  status: "ok" | "error";
  attempts: number;
}

const MAX_REVISIONS = 3;
const MAX_STREAM_ATTEMPTS = 3;

function isRateLimitError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    error.status === 429
  );
}

async function generateValidDraft(
  behavior: MockBehavior,
  state: MockState,
): Promise<boolean> {
  for (let attempt = 1; attempt <= MAX_STREAM_ATTEMPTS; attempt += 1) {
    let text: string;

    try {
      text = await mockStream(behavior, state);
    } catch (error) {
      if (isRateLimitError(error) && attempt < MAX_STREAM_ATTEMPTS) {
        continue;
      }
      return false;
    }

    try {
      extractJson(text);
      return true;
    } catch {
      if (attempt === MAX_STREAM_ATTEMPTS) {
        return false;
      }
    }
  }

  return false;
}

/**
 * Runs one content-generation pass: stream a draft, extract it, revise until it
 * passes review, then hand off to the next stage.
 *
 * This is a faithful (stripped-down) reproduction of the real pipeline — and it
 * ships with three real bugs from that pipeline. Your job is to fix them so the
 * test suite passes. See the README for the symptoms. (Do not edit the tests.)
 */
export async function generate(input: GenerateInput): Promise<GenerateResult> {
  const state: MockState = { calls: 0 };

  if (!(await generateValidDraft(input.behavior, state))) {
    return { status: "error", attempts: 0 };
  }

  // Revise until the draft passes review.
  let attempt = 0;
  while (!input.reviewPasses(attempt)) {
    if (attempt === MAX_REVISIONS) {
      return { status: "error", attempts: attempt };
    }
    attempt += 1;
  }

  try {
    await input.advanceToNextStage();
  } catch {
    return { status: "error", attempts: attempt };
  }

  return { status: "ok", attempts: attempt };
}

export { MAX_REVISIONS };
