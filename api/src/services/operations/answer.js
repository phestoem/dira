// Ticket 02 answer path: a lookup plan -> resolve_subjects -> lookup -> cite_sources -> template. Pure code.
// Returns one of:
//   { path: "operations", text, citations, factIds, conflict? }  answered from confirmed state (or "not recorded"
//                                                                 with pending proposals shown as unconfirmed)
//   { path: "clarify", text, options }                           the subject could mean several people
//   { path: "fall_through", reason }                             nothing here answers: the old path takes over
import { resolveSubjects } from "./resolve.js";
import { citeSources, lookup } from "./lookup.js";
import { citationLine, clarifyLine, conflictLine, notRecorded, statement, unconfirmedLine } from "./templates.js";

export const PREDICATES = new Set(["born_on", "born_in", "lives_in", "died_on"]);
const DEFAULT_TZ = process.env.DIRA_TIME_ZONE || "Europe/Helsinki";

export async function answerLookup(userId, plan, { timeZone = DEFAULT_TZ } = {}) {
  if (plan?.operation !== "lookup" || !PREDICATES.has(plan.predicate)) return { path: "fall_through", reason: "not a lookup this path answers" };
  const { people, label } = await resolveSubjects(userId, plan.subject);
  if (!people.length) return { path: "fall_through", reason: "subject not found" };
  if (people.length > 1) return { path: "clarify", text: clarifyLine(label, people), options: people };
  const [subject] = people;
  const { confirmed, proposed } = await lookup(userId, subject.id, plan.predicate);
  if (!confirmed.length && !proposed.length) return { path: "fall_through", reason: "no confirmed or proposed value" };

  const cite = async (groups) => Promise.all(groups.map(async (g) => ({ ...g, citations: await citeSources(userId, g.facts) })));
  const sure = await cite(confirmed);
  const pending = await cite(proposed);
  const unconfirmed = unconfirmedLine(plan.predicate, pending, timeZone);
  const join = (...parts) => parts.filter(Boolean).join(" ");

  if (sure.length > 1) {
    return {
      path: "operations",
      conflict: true,
      text: join(conflictLine(subject, plan.predicate, sure, timeZone), unconfirmed),
      citations: sure.flatMap((g) => g.citations),
      factIds: sure.flatMap((g) => g.facts.map((f) => f.id)),
    };
  }
  if (sure.length === 1) {
    const [only] = sure;
    return {
      path: "operations",
      text: join(statement(subject, plan.predicate, only.value), citationLine(only.citations, timeZone), unconfirmed),
      citations: only.citations,
      factIds: only.facts.map((f) => f.id),
    };
  }
  return { path: "operations", text: join(notRecorded(subject, plan.predicate), unconfirmed), citations: [], factIds: [] };
}
