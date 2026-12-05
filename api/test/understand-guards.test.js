// Ticket 02, understand step: the model is stubbed; these tests pin the code around it.
// The guards drop anything without exact evidence, with a date part the text does not state, or with a subject the
// text does not name unambiguously (zero wrong-person). Dropped items are never repaired.
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/prisma.js";
import { buildContext, understand } from "../src/services/understand/understand.js";

test.after(async () => {
  await prisma.$disconnect();
});

const person = (handle, id, name, extra = {}) => ({ handle, id, name, aliases: [], kind: null, kin: [], isSelf: false, ...extra });
const SELF = person("p0", "id-self", "Ingrid Solberg", { isSelf: true });
const ASTRID = person("p1", "id-astrid", "Astrid Solberg", { aliases: ["Astrid"], kind: "sister", kin: ["sister", "sibling"] });
const AMANI = person("p2", "id-amani", "Amani Juma", { kind: "brother", kin: ["brother"] });
const CONTEXT = { people: [SELF, ASTRID, AMANI] };

const stub = (output) => async () => JSON.stringify(output);
const fact = (predicate, subject, extra) => ({ predicate, subject, ...extra });
const run = (text, output, context = CONTEXT) => understand(text, context, { model: stub(output) });

test("a stated birth date and place become proposals pinned to the named person", async () => {
  const text = "Astrid was born on 3 March 1985 in Bergen.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, { date: { year: 1985, month: 3, day: 3, approximate: false }, evidence: "Astrid was born on 3 March 1985" }),
    fact("born_in", { ref: "p1" }, { place: "Bergen", evidence: "Astrid was born on 3 March 1985 in Bergen" }),
  ] });
  assert.equal(out.kind, "statement");
  assert.deepEqual(out.proposals, [
    { predicate: "born_on", subject: { entityId: "id-astrid" }, value: { date: "1985-03-03", precision: "day", approximate: false }, evidenceText: "Astrid was born on 3 March 1985" },
    { predicate: "born_in", subject: { entityId: "id-astrid" }, value: { place: "Bergen" }, evidenceText: "Astrid was born on 3 March 1985 in Bergen" },
  ]);
  assert.deepEqual([out.dropped, out.clarify], [[], []]);
});

test("precision follows what the text states: month, year, approximate", async () => {
  const text = "Astrid was born in March 1985. Amani was born around 1990.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, { date: { year: 1985, month: 3 }, evidence: "Astrid was born in March 1985" }),
    fact("born_on", { ref: "p2" }, { date: { year: 1990, approximate: true }, evidence: "Amani was born around 1990" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => p.value), [
    { date: "1985-03-01", precision: "month", approximate: false },
    { date: "1990-01-01", precision: "year", approximate: true },
  ]);
});

test("a day or month the evidence does not state is never kept: the item is dropped", async () => {
  const text = "Astrid was born in March 1985 and Amani in 1990.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, { date: { year: 1985, month: 3, day: 1 }, evidence: "Astrid was born in March 1985" }),
    fact("born_on", { ref: "p2" }, { date: { year: 1990, month: 6 }, evidence: "Amani in 1990" }),
    fact("born_on", { ref: "p2" }, { date: { year: 1991 }, evidence: "Amani in 1990" }),
  ] });
  assert.deepEqual(out.proposals, []);
  assert.deepEqual(out.dropped.map((d) => d.reason), ["day not stated in the evidence", "month not stated in the evidence", "year not stated in the evidence"]);
});

test("evidence that is not an exact part of the text, a place not in it, or an invalid date is dropped", async () => {
  const text = "Astrid was born in Bergen.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, { place: "Bergen", evidence: "Astrid was born in bergen city" }),
    fact("born_in", { ref: "p1" }, { place: "Oslo", evidence: "Astrid was born in Bergen" }),
    fact("born_on", { ref: "p1" }, { date: { year: 1985, month: 2, day: 30 }, evidence: "Astrid was born in Bergen" }),
  ] });
  assert.deepEqual(out.dropped.map((d) => d.reason), ["evidence is not in the text", "place not stated in the evidence", "not a valid date"]);
  assert.deepEqual(out.proposals, []);
});

test("a predicate outside the class or an unknown person handle is dropped", async () => {
  const text = "Astrid owns a boat. Astrid lives in Bergen.";
  const out = await run(text, { kind: "statement", facts: [
    fact("owns", { ref: "p1" }, { place: "a boat", evidence: "Astrid owns a boat" }),
    fact("lives_in", { ref: "p9" }, { place: "Bergen", evidence: "Astrid lives in Bergen" }),
  ] });
  assert.deepEqual(out.dropped.map((d) => d.reason), ["predicate outside this path", "unknown person"]);
});

test("wrong-person trap: a fact bound to someone the evidence does not name is dropped", async () => {
  const text = "Astrid was born in Bergen and Amani in Mwanza.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, { place: "Bergen", evidence: "Astrid was born in Bergen" }),
    fact("born_in", { ref: "p1" }, { place: "Mwanza", evidence: "Amani in Mwanza" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => [p.subject.entityId, p.value.place]), [["id-astrid", "Bergen"]]);
  assert.deepEqual(out.dropped.map((d) => d.reason), ["person not named in the evidence"]);
});

test("a name two people share asks instead of guessing", async () => {
  const context = { people: [...CONTEXT.people, person("p3", "id-astrid-b", "Astrid Berg", { aliases: ["Astrid"] })] };
  const out = await run("Astrid was born in Bergen.", { kind: "statement", facts: [
    fact("born_in", { ref: "p1" }, { place: "Bergen", evidence: "Astrid was born in Bergen" }),
  ] }, context);
  assert.deepEqual(out.proposals, []);
  assert.deepEqual(out.clarify, [{ text: "Which Astrid do you mean: Astrid Berg or Astrid Solberg?", options: [{ id: "id-astrid-b", name: "Astrid Berg" }, { id: "id-astrid", name: "Astrid Solberg" }] }]);
  // The full name settles it.
  const settled = await run("Astrid Berg was born in Bergen.", { kind: "statement", facts: [
    fact("born_in", { ref: "p3" }, { place: "Bergen", evidence: "Astrid Berg was born in Bergen" }),
  ] }, context);
  assert.deepEqual(settled.proposals.map((p) => p.subject), [{ entityId: "id-astrid-b" }]);
});

test("kin words: one match is pinned, none or several ask; the kin word must be in the evidence", async () => {
  const one = await run("My sister lives in Bergen.", { kind: "statement", facts: [
    fact("lives_in", { kin: "sister" }, { place: "Bergen", evidence: "My sister lives in Bergen" }),
  ] });
  assert.deepEqual(one.proposals.map((p) => p.subject), [{ entityId: "id-astrid" }]);
  const none = await run("My mother lives in Bergen.", { kind: "statement", facts: [
    fact("lives_in", { kin: "mother" }, { place: "Bergen", evidence: "My mother lives in Bergen" }),
  ] });
  assert.deepEqual([none.proposals, none.clarify.map((c) => c.text)], [[], ["I don't have your mother recorded. What is their name?"]]);
  const two = await run("My sister lives in Bergen.", { kind: "statement", facts: [
    fact("lives_in", { kin: "sister" }, { place: "Bergen", evidence: "My sister lives in Bergen" }),
  ] }, { people: [...CONTEXT.people, person("p3", "id-kari", "Kari Solberg", { kind: "sister", kin: ["sister"] })] });
  assert.equal(two.clarify[0].text, "Which sister do you mean: Astrid Solberg or Kari Solberg?");
  // No family word in the evidence, and the person it names is not a brother: dropped.
  const unstated = await run("Astrid lives in Bergen.", { kind: "statement", facts: [
    fact("lives_in", { kin: "brother" }, { place: "Bergen", evidence: "Astrid lives in Bergen" }),
  ] });
  assert.deepEqual(unstated.dropped.map((d) => d.reason), ["kin word not in the evidence"]);
});

test("a kin subject whose evidence names exactly one person with that kin is pinned; another person is not", async () => {
  const named = await run("Kaka yangu Amani alizaliwa Mwanza.", { kind: "statement", facts: [
    fact("born_in", { kin: "brother" }, { place: "Mwanza", evidence: "Amani alizaliwa Mwanza" }),
  ] });
  assert.deepEqual(named.proposals.map((p) => p.subject), [{ entityId: "id-amani" }]);
  const other = await run("Astrid alizaliwa Mwanza.", { kind: "statement", facts: [
    fact("born_in", { kin: "brother" }, { place: "Mwanza", evidence: "Astrid alizaliwa Mwanza" }),
  ] });
  assert.deepEqual(other.dropped.map((d) => d.reason), ["kin word not in the evidence"]);
});

test("a date given flat on the fact (year/month/day beside the predicate) is read the same", async () => {
  const out = await run("Astrid was born on 3 March 1985.", { kind: "statement", facts: [
    fact("born_on", { ref: "p1" }, { year: 1985, month: 3, day: 3, approximate: false, evidence: "Astrid was born on 3 March 1985" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => p.value), [{ date: "1985-03-03", precision: "day", approximate: false }]);
});

test("the owner as subject needs a first-person word in the evidence", async () => {
  const ok = await run("I was born in Tromsø.", { kind: "statement", facts: [
    fact("born_in", { self: true }, { place: "Tromsø", evidence: "I was born in Tromsø" }),
  ] });
  assert.deepEqual(ok.proposals.map((p) => p.subject), [{ entityId: "id-self" }]);
  const wrong = await run("Astrid was born in Tromsø.", { kind: "statement", facts: [
    fact("born_in", { self: true }, { place: "Tromsø", evidence: "Astrid was born in Tromsø" }),
  ] });
  assert.deepEqual(wrong.dropped.map((d) => d.reason), ["no first-person word in the evidence"]);
});

test("a new name becomes a new-person proposal; a name already known is that person", async () => {
  const out = await run("Oda was born in Tromsø and Amani in Mwanza.", { kind: "statement", facts: [
    fact("born_in", { newName: "Oda" }, { place: "Tromsø", evidence: "Oda was born in Tromsø" }),
    fact("born_in", { newName: "Amani" }, { place: "Mwanza", evidence: "Amani in Mwanza" }),
    fact("born_in", { newName: "Hulda" }, { place: "Mwanza", evidence: "Amani in Mwanza" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => p.subject), [{ newPerson: { name: "Oda" } }, { entityId: "id-amani" }]);
  assert.deepEqual(out.dropped.map((d) => d.reason), ["person not named in the evidence"]);
});

test("Swahili: a statement with a kin word and a name, year precision", async () => {
  const text = "Kaka yangu Amani alizaliwa Mwanza mwaka 1990.";
  const out = await run(text, { kind: "statement", facts: [
    fact("born_in", { ref: "p2" }, { place: "Mwanza", evidence: "Amani alizaliwa Mwanza" }),
    fact("born_on", { ref: "p2" }, { date: { year: 1990 }, evidence: "Amani alizaliwa Mwanza mwaka 1990" }),
  ] });
  assert.deepEqual(out.proposals.map((p) => [p.subject.entityId, p.predicate, p.value]), [
    ["id-amani", "born_in", { place: "Mwanza" }],
    ["id-amani", "born_on", { date: "1990-01-01", precision: "year", approximate: false }],
  ]);
  const day = await run("Amani alizaliwa tarehe 3 Machi 1990.", { kind: "statement", facts: [
    fact("born_on", { ref: "p2" }, { date: { year: 1990, month: 3, day: 3 }, evidence: "Amani alizaliwa tarehe 3 Machi 1990" }),
  ] });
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

test("the model sees handles, names and kin, never entity ids or anything beyond the message", async () => {
  let seen;
  await understand("Astrid was born in Bergen.", CONTEXT, { model: async (messages) => { seen = messages; return JSON.stringify({ kind: "other" }); } });
  const all = seen.map((m) => m.content).join("\n");
  for (const text of ["p1 | Astrid Solberg", "aliases: Astrid", "sister", "Astrid was born in Bergen."]) assert.ok(all.includes(text), text);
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
