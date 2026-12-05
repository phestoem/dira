// Ticket 02, understand step (seam 1): a typed message + compact confirmed context -> proposals or a lookup plan.
// One model call proposes; the code below decides what survives. Guards drop (never repair) anything that:
//   - is outside this path's predicates (born_on, born_in, lives_in);
//   - has evidence that is not an exact part of the message;
//   - states a year, month, day or place the evidence does not contain (never invent a day);
//   - is bound to a person the evidence does not name, or a name/kin word that fits several people (ask instead):
//     zero wrong-person.
// Lexicons here (month names, kin words, first-person words) are write-path safety checks only, never the
// understanding itself (spec: lexicons only as guards).
import { prisma } from "../../prisma.js";
import { isConfirmedEntity } from "../domain/shape.js";
import { GENERIC_KIN, KINDS, resolveSubjects } from "../operations/resolve.js";
import { clarifyLine } from "../operations/templates.js";
import { valueKey } from "../confirm/proposals.js";
import { understandModel } from "./model.js";

export const PREDICATES = ["born_on", "born_in", "lives_in"];

const PROMPT = `You read one message from the owner of a personal life record and return JSON only.
Decide "kind": "statement" (the owner states facts), "question" (the owner asks), or "other".
Only these facts count, about a person:
- born_on: a birth date. Give only the parts the message states: {"year":1985,"month":3,"day":3,"approximate":false}. Leave out month or day when the message does not say them. "approximate": true when the message says around/about/circa/takriban/karibu.
- born_in: a birthplace: "place".
- lives_in: where the person lives now: "place".
Anything else (money, events, feelings, other facts) is not part of this: leave it out. If nothing fits, use "other".
These facts count for anyone: people in the People list, the owner, and named people who are not in the list.
Each fact needs a subject:
- {"ref":"p1"}: a person from the People list, when the message names them (name or alias);
- {"self":true}: the owner (I, my, me; Swahili mimi, nilizaliwa, naishi);
- {"kin":"sister"}: when only a family word identifies the person (sister, brother, mother, father, daughter, son, wife, husband, sibling, child, parent, spouse; Swahili dada, kaka, mama, baba, binti, mtoto, mke, mume). Use the English word. When the message gives a family word and a name of someone in the list, use "ref".
- {"newName":"Oda"}: a named person who is not in the list ("my friend Oda", "my colleague Oda").
Every fact needs "evidence": one unbroken piece of the message copied exactly, character for character: no "...", no changed or added words. It must contain the words that state the fact and the person's name, family word or "I". If the sentence refers to the person as "she", "he" or "they", start the evidence earlier so it includes the name.
The message may be in English or Swahili. Never guess a person, a date part or a place that the message does not state.
Example message: "Astrid was born on 3 March 1985 in Bergen, and my friend Oda lives in Tromsø."
{"kind":"statement","facts":[
 {"predicate":"born_on","subject":{"ref":"p1"},"date":{"year":1985,"month":3,"day":3,"approximate":false},"evidence":"Astrid was born on 3 March 1985"},
 {"predicate":"born_in","subject":{"ref":"p1"},"place":"Bergen","evidence":"Astrid was born on 3 March 1985 in Bergen"},
 {"predicate":"lives_in","subject":{"newName":"Oda"},"place":"Tromsø","evidence":"my friend Oda lives in Tromsø"}]}
Question about one of these facts: {"kind":"question","question":{"predicate":"born_on","subject":{"ref":"p1"}}}
Otherwise: {"kind":"other"}`;

// --- context -------------------------------------------------------------------------------------------------------

/** Confirmed people as short handles (no ids go to the model), with kin words from confirmed kind and links. */
export async function buildContext(userId) {
  const rows = (await prisma.entity.findMany({ where: { userId, entityType: "person" } })).filter(isConfirmedEntity);
  rows.sort((a, b) => Number(Boolean(b.isSelf)) - Number(Boolean(a.isSelf)) || a.name.localeCompare(b.name));
  const kin = new Map(rows.map((row) => [row.id, new Set(KINDS.has(String(row.kind || "").toLowerCase()) ? [row.kind.toLowerCase()] : [])]));
  for (const word of GENERIC_KIN) {
    const { people } = await resolveSubjects(userId, { kin: word });
    for (const p of people) kin.get(p.id)?.add(word);
  }
  return {
    people: rows.map((row, index) => ({
      handle: `p${index}`,
      id: row.id,
      name: row.name,
      aliases: row.aliases || [],
      kind: row.kind || null,
      kin: [...(kin.get(row.id) || [])].sort(),
      isSelf: Boolean(row.isSelf),
    })),
  };
}

function messagesFor(text, context) {
  const lines = context.people.map((p) => [p.handle, p.name, p.isSelf ? "you" : null, p.aliases.length ? `aliases: ${p.aliases.join(", ")}` : null, p.kin.length ? p.kin.join(", ") : null]
    .filter(Boolean).join(" | "));
  return [
    { role: "system", content: PROMPT },
    { role: "user", content: `People:\n${lines.join("\n") || "(none)"}\n\nMessage:\n${text}` },
  ];
}

// --- guards --------------------------------------------------------------------------------------------------------

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fold = (s) => String(s || "").trim().toLocaleLowerCase();
// Whole-word match that also works for letters outside ASCII (Tromsø, Mwanza).
const hasWord = (haystack, word) => Boolean(word) && new RegExp(`(?<![\\p{L}\\p{N}])${escape(String(word).trim())}(?![\\p{L}\\p{N}])`, "iu").test(haystack);

const MONTH_WORDS = [
  ["january", "jan", "januari"], ["february", "feb", "februari"], ["march", "mar", "machi"], ["april", "apr", "aprili"],
  ["may", "mei"], ["june", "jun", "juni"], ["july", "jul", "julai"], ["august", "aug", "agosti"],
  ["september", "sep", "sept", "septemba"], ["october", "oct", "oktoba"], ["november", "nov", "novemba"], ["december", "dec", "desemba"],
];
const KIN_WORDS = {
  sister: ["sister", "sis", "dada"], brother: ["brother", "kaka"], mother: ["mother", "mum", "mom", "mama"], father: ["father", "dad", "baba"],
  daughter: ["daughter", "binti"], son: ["son"], wife: ["wife", "mke"], husband: ["husband", "mume"],
  sibling: ["sibling", "sister", "brother", "dada", "kaka"], child: ["child", "children", "kid", "mtoto", "mwana"],
  parent: ["parent", "mzazi"], spouse: ["spouse", "wife", "husband", "mke", "mume"],
};
const FIRST_PERSON = /(?<![\p{L}\p{N}])(i|i'm|i've|my|me|mine|mimi|yangu|wangu|naishi|nili\p{L}*|nina\p{L}*|nime\p{L}*)(?![\p{L}\p{N}])/iu;

function numericDate(evidence, { year, month, day }) {
  const d = `0?${day}`, m = `0?${month}`;
  return [new RegExp(`(?<!\\d)${d}[./-]${m}[./-]${year}(?!\\d)`), new RegExp(`(?<!\\d)${year}-${m}-${d}(?!\\d)`)].some((re) => re.test(evidence));
}

function checkDate(date, evidence) {
  const year = Number(date?.year), month = date?.month == null ? null : Number(date.month), day = date?.day == null ? null : Number(date.day);
  const valid = Number.isInteger(year) && year >= 1000 && year <= 2100
    && (month === null || (Number.isInteger(month) && month >= 1 && month <= 12))
    && (day === null || (month !== null && Number.isInteger(day) && new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day));
  if (!valid) return { reason: "not a valid date" };
  if (!hasWord(evidence, String(year))) return { reason: "year not stated in the evidence" };
  const numeric = month !== null && day !== null && numericDate(evidence, { year, month, day });
  if (month !== null && !numeric && !MONTH_WORDS[month - 1].some((w) => hasWord(evidence, w))) return { reason: "month not stated in the evidence" };
  if (day !== null && !numeric && !new RegExp(`(?<!\\d)0?${day}(st|nd|rd|th)?(?!\\d)`, "i").test(evidence)) return { reason: "day not stated in the evidence" };
  const pad = (n) => String(n).padStart(2, "0");
  return {
    value: { date: `${year}-${pad(month ?? 1)}-${pad(day ?? 1)}`, precision: day !== null ? "day" : month !== null ? "month" : "year", approximate: date.approximate === true },
  };
}

const formsOf = (p) => [p.name, ...(p.aliases || []), String(p.name).trim().split(/\s+/).length > 1 ? String(p.name).trim().split(/\s+/)[0] : null].filter(Boolean);
const option = (p) => ({ id: p.id, name: p.name });
const byName = (a, b) => a.name.localeCompare(b.name);

// Who the evidence names, as { person } or { clarify } or { reason }.
function bindSubject(subject = {}, evidence, people) {
  const others = people.filter((p) => !p.isSelf);
  const owners = (form) => others.filter((p) => formsOf(p).some((f) => fold(f) === fold(form)));
  const pinByForms = (person, forms) => {
    const named = forms.filter((f) => hasWord(evidence, f));
    if (!named.length) return { reason: "person not named in the evidence" };
    if (named.some((f) => owners(f).length === 1)) return { person };
    const shared = [...new Map(named.flatMap(owners).map((p) => [p.id, p])).values()].sort(byName);
    return { clarify: { text: clarifyLine(named[0], shared), options: shared.map(option) } };
  };
  if (subject.ref) {
    const person = people.find((p) => p.handle === subject.ref);
    if (!person) return { reason: "unknown person" };
    if (person.isSelf) return FIRST_PERSON.test(evidence) ? { person } : { reason: "no first-person word in the evidence" };
    return pinByForms(person, formsOf(person));
  }
  if (subject.self) {
    const self = people.find((p) => p.isSelf);
    if (!FIRST_PERSON.test(evidence)) return { reason: "no first-person word in the evidence" };
    return self ? { person: self } : { reason: "unknown person" };
  }
  if (subject.kin) {
    const kin = fold(subject.kin);
    if (!KIN_WORDS[kin]?.some((w) => hasWord(evidence, w))) {
      // The family word may sit just outside the evidence ("Kaka yangu | Amani alizaliwa ..."): accept only when the
      // evidence names exactly one person and that person has this kin, so name and kin agree on one person.
      const named = others.filter((p) => formsOf(p).some((f) => hasWord(evidence, f)));
      if (named.length === 1 && named[0].kin.includes(kin) && formsOf(named[0]).some((f) => hasWord(evidence, f) && owners(f).length === 1)) return { person: named[0], kin };
      return { reason: "kin word not in the evidence" };
    }
    const matches = others.filter((p) => p.kin.includes(kin)).sort(byName);
    if (matches.length === 1) return { person: matches[0], kin };
    if (!matches.length) return { clarify: { text: `I don't have your ${kin} recorded. What is their name?`, options: [] }, kin };
    return { clarify: { text: clarifyLine(kin, matches), options: matches.map(option) }, kin };
  }
  if (subject.newName) {
    const name = String(subject.newName).trim();
    if (!hasWord(evidence, name)) return { reason: "person not named in the evidence" };
    const known = owners(name);
    if (known.length === 1) return { person: known[0] };
    if (known.length > 1) return { clarify: { text: clarifyLine(name, known.sort(byName)), options: known.sort(byName).map(option) } };
    return { newName: name };
  }
  return { reason: "no subject" };
}

function guardFact(item, text, people) {
  if (!PREDICATES.includes(item?.predicate)) return { reason: "predicate outside this path" };
  const evidence = typeof item.evidence === "string" ? item.evidence.trim() : "";
  if (!evidence || !text.includes(evidence)) return { reason: "evidence is not in the text" };
  const bound = bindSubject(item.subject, evidence, people);
  if (bound.reason || bound.clarify) return bound;
  let value;
  if (item.predicate === "born_on") {
    // Read a date given flat on the fact the same as a nested one (format only; the parts are still checked).
    const given = item.date && typeof item.date === "object" ? item.date : { year: item.year, month: item.month, day: item.day, approximate: item.approximate };
    const date = checkDate(given, evidence);
    if (date.reason) return date;
    value = date.value;
  } else {
    const place = typeof item.place === "string" ? item.place.trim() : "";
    if (!place || !hasWord(evidence, place)) return { reason: "place not stated in the evidence" };
    value = { place };
  }
  const subject = bound.person ? { entityId: bound.person.id } : { newPerson: { name: bound.newName } };
  return { proposal: { predicate: item.predicate, subject, value, evidenceText: evidence } };
}

function guardQuestion(question, text, people) {
  if (!PREDICATES.includes(question?.predicate)) return { reason: "predicate outside this path" };
  const subject = question.subject || {};
  if (subject.kin) {
    const kin = fold(subject.kin);
    if (!KIN_WORDS[kin]?.some((w) => hasWord(text, w))) return { reason: "kin word not in the evidence" };
    return { plan: { operation: "lookup", subject: { kin }, predicate: question.predicate } };
  }
  const bound = bindSubject(subject, text, people);
  if (bound.reason || bound.clarify) return bound;
  const planSubject = bound.person ? (bound.person.isSelf ? { self: true } : { id: bound.person.id }) : { name: bound.newName };
  return { plan: { operation: "lookup", subject: planSubject, predicate: question.predicate } };
}

function parse(raw) {
  try {
    const parsed = JSON.parse(String(raw || "").replace(/^```(?:json)?\s*|\s*```$/g, ""));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

// --- the step ------------------------------------------------------------------------------------------------------

/**
 * @param {string} text the typed message (its source)
 * @param {{ people: object[] }} context from buildContext
 * @param {{ model?: (messages: object[]) => Promise<string> }} options
 * @returns {Promise<{ kind: string, proposals: object[], plan: object|null, clarify: object[], dropped: object[], unavailable: boolean }>}
 */
export async function understand(text, context, { model = understandModel } = {}) {
  const message = String(text || "");
  const empty = (kind, unavailable) => ({ kind, proposals: [], plan: null, clarify: [], dropped: [], unavailable });
  let parsed;
  try {
    parsed = parse(await model(messagesFor(message, context)));
  } catch {
    return empty("other", true);
  }
  if (!parsed || !["statement", "question", "other"].includes(parsed.kind)) return empty("other", true);
  const out = empty(parsed.kind, false);
  const ask = (clarify) => { if (!out.clarify.some((c) => c.text === clarify.text)) out.clarify = [...out.clarify, clarify]; };

  if (parsed.kind === "statement") {
    const seen = new Set();
    (Array.isArray(parsed.facts) ? parsed.facts : []).forEach((item, index) => {
      const result = guardFact(item, message, context.people);
      if (result.reason) out.dropped = [...out.dropped, { index, predicate: item?.predicate ?? null, reason: result.reason }];
      else if (result.clarify) ask(result.clarify);
      else {
        const p = result.proposal;
        const key = `${p.predicate}|${p.subject.entityId || fold(p.subject.newPerson.name)}|${valueKey(p.predicate, p.value)}`;
        if (!seen.has(key)) { seen.add(key); out.proposals = [...out.proposals, p]; }
      }
    });
  } else if (parsed.kind === "question") {
    const result = guardQuestion(parsed.question, message, context.people);
    if (result.reason) out.dropped = [{ index: 0, predicate: parsed.question?.predicate ?? null, reason: result.reason }];
    else if (result.clarify) ask(result.clarify);
    else out.plan = result.plan;
  }
  return out;
}
