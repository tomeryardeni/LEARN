import { beforeEach, describe, expect, it, vi } from "vitest";
import { samples } from "./samples";

// The Claude API itself is replaced here: these tests cover what the app sends
// and how it uses the answer, not the service.
const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status = 500;
  }
  class Anthropic {
    static APIError = APIError;
    static AuthenticationError = class extends APIError {};
    static RateLimitError = class extends APIError {};
    beta = { messages: { parse } };
  }
  return { default: Anthropic };
});

const answer = (fields: Record<string, unknown>) => ({
  stop_reason: "end_turn",
  parsed_output: {
    category: "other",
    title: "הודעה",
    merchant: null,
    topic: null,
    amount: null,
    date: null,
    time: null,
    code: null,
    discount: null,
    done: false,
    ...fields,
  },
});

describe("hybrid classification", () => {
  beforeEach(() => {
    parse.mockReset();
    process.env.ANTHROPIC_API_KEY = "test-key";
    delete process.env.YOMI_AI_MODEL;
  });

  it("does not send a message the rules are sure about", async () => {
    const { classify } = await import("@/lib/classify");
    const result = await classify(samples.buyme);
    expect(result.classifiedBy).toBe("rules");
    expect(parse).not.toHaveBeenCalled();
  });

  it("sends an unclear message and uses the answer", async () => {
    parse.mockResolvedValue(
      answer({ category: "appointment", title: "ארוחת שישי אצל אמא", merchant: "אמא", date: "2026-12-04", time: "19:30" }),
    );
    const { classify } = await import("@/lib/classify");
    const result = await classify(samples.mom);

    expect(result).toMatchObject({ category: "appointment", classifiedBy: "ai" });
    expect(result.item).toMatchObject({
      kind: "appointment",
      title: "ארוחת שישי אצל אמא",
      date: "2026-12-04",
      time: "19:30",
      status: "active",
    });

    const request = parse.mock.calls[0][0];
    expect(request.model).toBe("claude-opus-5-5");
    expect(request.messages[0].content).toContain("Received: 2026-11-30");
    expect(request.messages[0].content).toContain("ארוחת שישי");
  });

  it("uses the configured model", async () => {
    process.env.YOMI_AI_MODEL = "claude-haiku-5-5";
    parse.mockResolvedValue(answer({ category: "personal" }));
    const { classify } = await import("@/lib/classify");
    await classify(samples.friend);
    expect(parse.mock.calls[0][0].model).toBe("claude-haiku-5-5");
  });

  it("drops a date or time that is not real", async () => {
    parse.mockResolvedValue(answer({ category: "event", date: "2026-13-45", time: "25:00", amount: -5 }));
    const { classify } = await import("@/lib/classify");
    const result = await classify(samples.notice);
    expect(result.item).toMatchObject({ kind: "event", date: null, time: null, amount: null });
  });

  it("keeps the rules' answer when the service fails or declines", async () => {
    const { classify } = await import("@/lib/classify");

    parse.mockRejectedValue(new Error("network down"));
    expect(await classify(samples.mom)).toMatchObject({ category: "personal", classifiedBy: "rules" });

    parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null });
    expect(await classify(samples.mom)).toMatchObject({ category: "personal", classifiedBy: "rules" });
  });

  it("stays on rules when no API key is configured", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const { classify } = await import("@/lib/classify");
    expect((await classify(samples.mom)).classifiedBy).toBe("rules");
    expect(parse).not.toHaveBeenCalled();
  });
});
