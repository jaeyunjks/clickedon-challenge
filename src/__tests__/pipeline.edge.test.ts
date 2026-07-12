import { describe, expect, it, vi } from "vitest";
import { generate, MAX_REVISIONS } from "../lib/pipeline";

describe("revision boundary", () => {
  it("accepts a draft that first passes on the final allowed revision", async () => {
    const advanceToNextStage = vi.fn(async () => {
      /* hand-off succeeds */
    });

    const result = await generate({
      behavior: "ok",
      advanceToNextStage,
      reviewPasses: (attempt) => attempt === MAX_REVISIONS,
    });

    expect(result).toEqual({ status: "ok", attempts: MAX_REVISIONS });
    expect(advanceToNextStage).toHaveBeenCalledOnce();
  });
});
