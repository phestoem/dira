// Ticket 02 glue between Home and the new path (only reached when DIRA_UNDERSTAND_V2 is on).
// v2Input: one typed message -> { kind: "card" } | { kind: "answer" } | null. null hands the message to the old path
//   unchanged: understand unavailable, nothing in this path's class, or an answer that falls through.
// v2Confirm: the owner's answer to a card.
import { buildContext, understand } from "./understand.js";
import { confirmCard, recordProposals } from "../confirm/proposals.js";
import { answerLookup } from "../operations/answer.js";
import { valuePhrase } from "../operations/templates.js";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function cardLine(item) {
  const who = item.subjectId ? item.subjectName : `${item.subjectName} (new person)`;
  const conflict = item.status === "conflict" ? " (differs from what is recorded; kept for you to resolve)" : "";
  return `${who}: ${valuePhrase(item.predicate, item.value)}${conflict}`;
}

export async function v2Input(userId, message, options = {}) {
  const context = await buildContext(userId);
  const understood = await understand(message, context, options);
  if (understood.unavailable) return null;

  if (understood.kind === "question") {
    if (understood.clarify.length) return { kind: "answer", intent: "question", text: understood.clarify.map((c) => c.text).join(" "), path: "clarify" };
    if (!understood.plan) return null;
    const answer = await answerLookup(userId, understood.plan);
    if (answer.path === "fall_through") return null;
    return { kind: "answer", intent: "question", text: answer.text, path: answer.path, citations: answer.citations || [], factIds: answer.factIds || [] };
  }

  if (understood.kind !== "statement" || (!understood.proposals.length && !understood.clarify.length)) return null;
  const { source, card, readonly } = await recordProposals(userId, { rawContent: message }, understood.proposals);
  const already = card.already.map((a) => `Already recorded: ${a.subjectName}, ${valuePhrase(a.predicate, a.value)}.`);
  const asks = understood.clarify.map((c) => c.text);
  if (!card.items.length) return { kind: "answer", intent: "intake_text", text: [...already, ...asks].join(" "), path: "understand_v2", sourceId: source?.id ?? null };
  const n = card.items.length;
  return {
    kind: "card",
    sourceId: source?.id ?? null,
    readonly,
    items: card.items.map((item) => ({ id: item.id, line: cardLine(item) })),
    text: [`Save ${n === 1 ? "this fact" : `these ${n} facts`} from your message?`, ...already, ...asks].join(" "),
  };
}

export async function v2Confirm(userId, sourceId, action) {
  const result = await confirmCard(userId, sourceId, action);
  const parts = [`Saved ${plural(result.confirmed, "fact", "facts")}.`];
  if (result.rejected) parts.push(`Left out ${result.rejected}.`);
  if (result.conflicts) parts.push(`Kept ${result.conflicts} for you to resolve (${result.conflicts === 1 ? "it differs" : "they differ"} from what is recorded).`);
  return { ...result, text: parts.join(" ") };
}
