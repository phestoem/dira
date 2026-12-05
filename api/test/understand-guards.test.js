// Ticket 02, understand step: the model is stubbed; these tests pin the code around it.
// Contract (2026-12-06): code splits the message into numbered sentences; the model names a sentence number per
// fact; the evidence is that original sentence. Guards still drop (never repair) anything whose value or date part
// is not stated, or whose subject is not the only person in the part of the sentence that states the value
// (zero wrong-person). A pronoun binds only to the one person its sentence mentions.
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/prisma.js";
import { buildContext, splitSentences, understand } from "../src/services/understand/understand.js";

test.after(async () => {
  await prisma.$disconnect();
});

const person = (handle, id, name, extra = {}) => ({ handle, id, name, aliases: [], kind: null, kin: [], isSelf: false, ...extra });
const SELF = person("p0", "id-self", "Ingrid Solberg", { isSelf: true });
const ASTRID = person("p1", "id-astrid", "Astrid Solberg", { aliases: ["Astrid"], kind: "sister", kin: ["sibling", "sister"] });
const AMANI = person("p2", "id-amani", "Amani Juma", { kind: "brother", kin: ["brother"] });
const CONTEXT = { people: [SELF, ASTRID, AMANI] };

const stub = (output) => async () => JSON.stringify(output);
const fact = (predicate, subject, sentence, extra) => ({ predicate, subject, sentence, ...extra });
const run = (text, output, context = CONTEXT) => understand(text, context, { model: stub(output) });
const reasons = (out) => out.dropped.map((d) => d.reason);

test("sentences: split on sentence ends and line breaks, original text kept", () => {
  assert.deepEqual(splitSentences("Astrid was born in Bergen. She lives in Oslo now!\nAmani lives in Mwanza"), [
    "Astrid was born in Bergen.", "She lives in Oslo now!", "Amani lives in Mwanza",
  ]);
  assert.deepEqual(splitSentences("  "), []);
});

test("a stated birth date and place become proposals; the evidence is the original sentence", async () => {
  const text = "Astrid was born on 3 March 1985 in Bergen. What a day.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, 1, { date: { year: 1985, month: 3, day: 3, approximate: false } }),
    fact("born_in", { ref: "p1" }, 1, { place: "Bergen" }),
  ] });
  assert.equal(out.kind, "statement");
  assert.deepEqual(out.proposals, [
    { predicate: "born_on", subject: { entityId: "id-astrid" }, value: { date: "1985-03-03", precision: "day", approximate: false }, evidenceText: "Astrid was born on 3 March 1985 in Bergen." },
    { predicate: "born_in", subject: { entityId: "id-astrid" }, value: { place: "Bergen" }, evidenceText: "Astrid was born on 3 March 1985 in Bergen." },
  ]);
  assert.deepEqual([out.dropped, out.clarify], [[], []]);
});

test("precision follows what the sentence states: month, year, approximate; a flat date reads the same", async () => {
  const out = await run("Astrid was born in March 1985. Amani was born around 1990.", { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, 1, { date: { year: 1985, month: 3 } }),
    fact("born_on", { ref: "p2" }, 2, { year: 1990, approximate: true }),
  ] });
  assert.deepEqual(out.proposals.map((p) => p.value), [
    { date: "1985-03-01", precision: "month", approximate: false },
    { date: "1990-01-01", precision: "year", approximate: true },
  ]);
});

test("a date part the sentence does not state is never kept; nor one from another person's clause", async () => {
  const out = await run("Astrid was born in March 1985. Amani was born in 1990.", { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, 1, { date: { year: 1985, month: 3, day: 1 } }),
    fact("born_on", { ref: "p2" }, 2, { date: { year: 1990, month: 6 } }),
    fact("born_on", { ref: "p2" }, 2, { date: { year: 1991 } }),
  ] });
  assert.deepEqual(reasons(out), ["day not stated in the sentence", "month not stated in the sentence", "year not stated in the sentence"]);
  const borrowed = await run("Amani was born in 1990 and Astrid in March 1985.", { kind: "statement", facts: [
    fact("born_on", { ref: "p2" }, 1, { date: { year: 1990, month: 3 } }),
  ] });
  assert.deepEqual(reasons(borrowed), ["month not stated in the sentence"]);
});

test("no such sentence, a place not in the sentence, an invalid date, a predicate outside the class, an unknown handle", async () => {
  const out = await run("Astrid was born in Bergen. Astrid owns a boat.", { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, 3, { place: "Bergen" }),
    fact("born_in", { ref: "p1" }, 1, { place: "Oslo" }),
    fact("born_on", { ref: "p1" }, 1, { date: { year: 1985, month: 2, day: 30 } }),
    fact("owns", { ref: "p1" }, 2, { place: "a boat" }),
    fact("born_in", { ref: "p9" }, 1, { place: "Bergen" }),
    { predicate: "born_in", subject: { ref: "p1" }, place: "Bergen", evidence: "Astrid was born in Bergen" },
  ] });
  assert.deepEqual(reasons(out), ["no such sentence", "place not stated in the sentence", "not a valid date", "predicate outside this path", "unknown person", "no such sentence"]);
  assert.deepEqual(out.proposals, []);
});

test("wrong-person trap: two people in one sentence; each value binds only to the person in its own clause", async () => {
  const out = await run("Astrid was born in Bergen and Amani in Mwanza.", { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, 1, { place: "Bergen" }),
    fact("born_in", { ref: "p1" }, 1, { place: "Mwanza" }),
    fact("born_in", { ref: "p2" }, 1, { place: "Mwanza" }),
    fact("born_in", { ref: "p2" }, 1, { place: "Bergen" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => [p.subject.entityId, p.value.place]), [["id-astrid", "Bergen"], ["id-amani", "Mwanza"]]);
  assert.deepEqual(reasons(out), ["person not named in the sentence", "person not named in the sentence"]);
});

test("rule (a): a pronoun binds to the one person its sentence mentions, never across sentences or among several", async () => {
  const same = await run("Astrid was born in Bergen but she lives in Oslo now.", { kind: "statement", facts: [
    fact("lives_in", { ref: "p1" }, 1, { place: "Oslo" }),
  ] });
  assert.deepEqual(same.proposals.map((p) => [p.subject.entityId, p.value.place]), [["id-astrid", "Oslo"]]);
  const across = await run("Astrid was born in Bergen. She lives in Oslo now.", { kind: "statement", facts: [
    fact("lives_in", { ref: "p1" }, 2, { place: "Oslo" }),
  ] });
  assert.deepEqual(reasons(across), ["person not named in the sentence"]);
  const several = await run("Astrid met Amani in Bergen and she lives in Oslo.", { kind: "statement", facts: [
    fact("lives_in", { ref: "p1" }, 1, { place: "Oslo" }),
  ] });
  assert.deepEqual(reasons(several), ["another person in the same part of the sentence"]);
});

test("an unknown name counts as a person: a known person never takes the value of a clause naming someone else", async () => {
  const out = await run("Oda was born in Bergen and Astrid lives in Oslo.", { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, 1, { place: "Bergen" }),
    fact("lives_in", { ref: "p1" }, 1, { place: "Oslo" }),
    fact("born_in", { newName: "Oda" }, 1, { place: "Bergen" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => [p.subject, p.value.place]), [[{ entityId: "id-astrid" }, "Oslo"], [{ newPerson: { name: "Oda" } }, "Bergen"]]);
  assert.deepEqual(reasons(out), ["person not named in the sentence"]);
});

test("a name two people share asks instead of guessing; the full name settles it", async () => {
  const context = { people: [...CONTEXT.people, person("p3", "id-astrid-b", "Astrid Berg", { aliases: ["Astrid"] })] };
  const out = await run("Astrid was born in Bergen.", { kind: "statement", facts: [fact("born_in", { ref: "p1" }, 1, { place: "Bergen" })] }, context);
  assert.deepEqual(out.proposals, []);
  assert.deepEqual(out.clarify, [{ text: "Which Astrid do you mean: Astrid Berg or Astrid Solberg?", options: [{ id: "id-astrid-b", name: "Astrid Berg" }, { id: "id-astrid", name: "Astrid Solberg" }] }]);
  const settled = await run("Astrid Berg was born in Bergen.", { kind: "statement", facts: [fact("born_in", { ref: "p3" }, 1, { place: "Bergen" })] }, context);
  assert.deepEqual(settled.proposals.map((p) => p.subject), [{ entityId: "id-astrid-b" }]);
});

test("kin words: one match is pinned, none or several ask; name and kin agreeing pins; otherwise dropped", async () => {
  const one = await run("My sister lives in Bergen.", { kind: "statement", facts: [fact("lives_in", { kin: "sister" }, 1, { place: "Bergen" })] });
  assert.deepEqual(one.proposals.map((p) => p.subject), [{ entityId: "id-astrid" }]);
  const none = await run("My mother lives in Bergen.", { kind: "statement", facts: [fact("lives_in", { kin: "mother" }, 1, { place: "Bergen" })] });
  assert.deepEqual([none.proposals, none.clarify.map((c) => c.text)], [[], ["I don't have your mother recorded. What is their name?"]]);
  const two = await run("My sister lives in Bergen.", { kind: "statement", facts: [fact("lives_in", { kin: "sister" }, 1, { place: "Bergen" })] },
    { people: [...CONTEXT.people, person("p3", "id-kari", "Kari Solberg", { kind: "sister", kin: ["sister"] })] });
  assert.equal(two.clarify[0].text, "Which sister do you mean: Astrid Solberg or Kari Solberg?");
  const agreed = await run("Kaka yangu Amani alizaliwa Mwanza.", { kind: "statement", facts: [fact("born_in", { kin: "brother" }, 1, { place: "Mwanza" })] });
  assert.deepEqual(agreed.proposals.map((p) => p.subject), [{ entityId: "id-amani" }]);
  const other = await run("Astrid lives in Bergen.", { kind: "statement", facts: [fact("lives_in", { kin: "brother" }, 1, { place: "Bergen" })] });
  assert.deepEqual(reasons(other), ["kin word not in the sentence"]);
  const mixed = await run("My sister lives in Oslo and my brother in Bergen.", { kind: "statement", facts: [fact("lives_in", { kin: "sister" }, 1, { place: "Bergen" })] });
  assert.deepEqual(reasons(mixed), ["kin word not in the sentence"]);
});

test("the owner as subject needs a first-person subject word (I, nili-, naishi) in the value's part", async () => {
  const ok = await run("I was born in Tromsø on 12 May 1980.", { kind: "statement", facts: [
    fact("born_in", { self: true }, 1, { place: "Tromsø" }),
    fact("born_on", { self: true }, 1, { date: { year: 1980, month: 5, day: 12 } }),
  ] });
  assert.deepEqual(ok.proposals.map((p) => [p.subject.entityId, p.predicate]), [["id-self", "born_in"], ["id-self", "born_on"]]);
  const sw = await run("Nilizaliwa Kibaha, mwaka 1980.", { kind: "statement", facts: [fact("born_on", { self: true }, 1, { date: { year: 1980 } })] });
  assert.deepEqual(sw.proposals.map((p) => p.subject), [{ entityId: "id-self" }]);
  const other = await run("Astrid was born in Tromsø.", { kind: "statement", facts: [fact("born_in", { self: true }, 1, { place: "Tromsø" })] });
  assert.deepEqual(reasons(other), ["no first-person word in the sentence"]);
  const friend = await run("My friend Oda was born in Tromsø.", { kind: "statement", facts: [fact("born_in", { self: true }, 1, { place: "Tromsø" })] });
  assert.deepEqual(reasons(friend), ["no first-person word in the sentence"]);
});

test("a new name becomes a new-person proposal; a name already known is that person; a name not in the sentence is dropped", async () => {
  const out = await run("My friend Oda was born in Tromsø. Amani was born in Mwanza.", { kind: "statement", facts: [
    fact("born_in", { newName: "Oda" }, 1, { place: "Tromsø" }),
    fact("born_in", { newName: "Amani" }, 2, { place: "Mwanza" }),
    fact("born_in", { newName: "Hulda" }, 2, { place: "Mwanza" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => p.subject), [{ newPerson: { name: "Oda" } }, { entityId: "id-amani" }]);
  assert.deepEqual(reasons(out), ["person not named in the sentence"]);
});

test("Swahili: kin word and name, year and day precision", async () => {
  const out = await run("Kaka yangu Amani alizaliwa Mwanza mwaka 1990.", { kind: "statement", facts: [
    fact("born_in", { ref: "p2" }, 1, { place: "Mwanza" }),
    fact("born_on", { ref: "p2" }, 1, { date: { year: 1990 } }),
  ] });
  assert.deepEqual(out.proposals.map((p) => [p.subject.entityId, p.predicate, p.value]), [
    ["id-amani", "born_in", { place: "Mwanza" }],
    ["id-amani", "born_on", { date: "1990-01-01", precision: "year", approximate: false }],
  ]);
  const day = await run("Amani alizaliwa tarehe 3 Machi 1990.", { kind: "statement", facts: [fact("born_on", { ref: "p2" }, 1, { date: { year: 1990, month: 3, day: 3 } })] });
  assert.deepEqual(day.proposals.map((p) => p.value), [{ date: "1990-03-03", precision: "day", approximate: false }]);
});

test("a question becomes a lookup plan with its subject pinned; ambiguity asks", async () => {
  const out = await run("When was Astrid born?", { kind: "question", question: { predicate: "born_on", subject: { ref: "p1" } } });
  assert.deepEqual([out.kind, out.plan, out.proposals], ["question", { operation: "lookup", subject: { id: "id-astrid" }, predicate: "born_on" }, []]);
  const kin = await run("Where does my sister live?", { kind: "question", question: { predicate: "lives_in", subject: { kin: "sister" } } });
  assert.deepEqual(kin.plan.subject, { kin: "sister" });
  const self = await run("Where was I born?", { kind: "question", question: { predicate: "born_in", subject: { self: true } } });
  assert.deepEqual(self.plan.subject, { self: true });
  const wrong = await run("When was Amani born?", { kind: "question", question: { predicate: "born_on", subject: { ref: "p1" } } });
  assert.equal(wrong.plan, null);
  const outside = await run("How much did I pay for the plot?", { kind: "question", question: { predicate: "paid", subject: { self: true } } });
  assert.equal(outside.plan, null);
});

test("model failure or a reply that is not JSON leaves the message to the old path", async () => {
  const failing = await understand("Astrid was born in Bergen.", CONTEXT, { model: async () => { throw new Error("down"); } });
  assert.deepEqual([failing.kind, failing.unavailable, failing.proposals], ["other", true, []]);
  const garbled = await understand("Astrid was born in Bergen.", CONTEXT, { model: async () => "not json" });
  assert.deepEqual([garbled.kind, garbled.unavailable], ["other", true]);
  const other = await run("What a long week.", { kind: "other" });
  assert.deepEqual([other.kind, other.proposals, other.plan, other.unavailable], ["other", [], null, false]);
});

test("the model sees numbered sentences, handles, names and kin; never entity ids", async () => {
  let seen;
  await understand("Astrid was born in Bergen. She lives in Oslo.", CONTEXT, { model: async (messages) => { seen = messages; return JSON.stringify({ kind: "other" }); } });
  const all = seen.map((m) => m.content).join("\n");
  for (const text of ["p1 | Astrid Solberg", "aliases: Astrid", "sister", "1. Astrid was born in Bergen.", "2. She lives in Oslo."]) assert.ok(all.includes(text), text);
  for (const id of ["id-self", "id-astrid", "id-amani"]) assert.ok(!all.includes(id), id);
});

test("buildContext lists confirmed people only, with kin from confirmed kind and confirmed links", async () => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const user = await prisma.user.create({ data: { email: `ctx-${stamp}@example.com`, handle: `ctx${stamp}`, name: "Ingrid Solberg" } });
  try {
    const self = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Ingrid Solberg", isSelf: true } });
    const astrid = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Solberg", aliases: ["Astrid"], kind: "sister" } });
    await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Sigrid", attributes: { truthStatus: "proposed" } } });
    await prisma.entity.create({ data: { userId: user.id, entityType: "place", name: "Bergen" } });
    await prisma.relationship.create({ data: { userId: user.id, fromKind: "entity", fromId: self.id, toKind: "entity", toId: astrid.id, type: "sibling_of", category: "family", status: "confirmed", source: "test" } });
    const context = await buildContext(user.id);
    assert.deepEqual(context.people.map((p) => [p.handle, p.name, p.isSelf, p.kin]), [
      ["p0", "Ingrid Solberg", true, []],
      ["p1", "Astrid Solberg", false, ["sibling", "sister"]],
    ]);
    assert.equal(context.people[1].id, astrid.id);
  } finally {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
  }
});
