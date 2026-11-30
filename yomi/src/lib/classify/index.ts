import { CONFIDENT, type Category, type Classification, type RawMessage } from "../types";
import { aiAvailable, classifyWithAI } from "./ai";
import { classifyByRules, extractItem } from "./rules";

export { aiAvailable, aiModel } from "./ai";
export { classifyByRules, extractItem } from "./rules";

/**
 * Hybrid classification: keyword rules decide the clear cases on their own,
 * and only messages the rules are unsure about are sent to Claude.
 */
export async function classify(raw: RawMessage, options: { ai?: boolean } = {}): Promise<Classification> {
  const byRules = classifyByRules(raw);
  const useAI = options.ai ?? aiAvailable();
  if (!useAI || byRules.confidence >= CONFIDENT) return byRules;
  return (await classifyWithAI(raw)) ?? byRules;
}

/** The person corrected the category by hand: keep their choice, re-extract the details. */
export function classifyAs(raw: RawMessage, category: Category): Classification {
  return { category, confidence: 1, classifiedBy: "manual", item: extractItem(raw, category) };
}
