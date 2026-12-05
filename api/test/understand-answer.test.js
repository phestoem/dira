// Ticket 02, answer / operations (exact): confirmed graph + a lookup plan in -> templated answer + citations out.
// Pure code: no model and no network on this path (fetch throws for the whole file).
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/prisma.js";
import { answerLookup } from "../src/services/operations/answer.js";

const realFetch = globalThis.fetch;
test.before(() => {
  globalThis.fetch = () => { throw new Error("network call on the answer path"); };
});
test.after(async () => {
  globalThis.fetch = realFetch;
  await prisma.$disconnect();
});

const TZ = { timeZone: "Europe/Helsinki" };
const RECEIVED = new Date("2026-12-05T10:00:00.000Z");

async function withGraph(fn) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const user = await prisma.user.create({ data: { email: `answer-${stamp}@example.com`, handle: `answer${stamp}`, name: "Ingrid Solberg" } });
  try {
    const self = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Ingrid Solberg", isSelf: true } });
    const astrid = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Solberg", aliases: ["Astrid"], kind: "sister" } });
    const source = (rawContent, receivedAt = RECEIVED, channel = "manual") => prisma.source.create({ data: { userId: user.id, rawContent, receivedAt, channel } });
    const fact = (subjectId, predicate, value, truthStatus, sourceIds) => prisma.fact.create({
      data: { userId: user.id, subjectKind: "entity", subjectId, predicate, value, truthStatus, sourceIds, evidenceText: "evidence" },
    });
    await fn({ user, self, astrid, source, fact });
  } finally {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
  }
}

const bornOn = (date, precision = "day", approximate = false) => ({ date, precision, approximate });
const ask = (userId, subject, predicate) => answerLookup(userId, { operation: "lookup", subject, predicate }, TZ);

test("a confirmed birth date is answered by template with its source cited", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    const s = await source("Astrid was born on 3 March 1985.");
    const f = await fact(astrid.id, "born_on", bornOn("1985-03-03"), "confirmed", [s.id]);
    const answer = await ask(user.id, { name: "Astrid" }, "born_on");
    assert.equal(answer.path, "operations");
    assert.equal(answer.text, "Astrid Solberg was born on 3 March 1985. Source: your message of 5 December 2026.");
    assert.deepEqual(answer.factIds, [f.id]);
    assert.deepEqual(answer.citations, [{ kind: "source", id: s.id, channel: "manual", receivedAt: RECEIVED.toISOString() }]);
  });
});

test("the date is worded at its own precision and never gains a day or month", async () => {
  const cases = [
    [bornOn("1985-03-01", "month"), "Astrid Solberg was born in March 1985."],
    [bornOn("1985-01-01", "year"), "Astrid Solberg was born in 1985."],
    [bornOn("1985-01-01", "year", true), "Astrid Solberg was born around 1985."],
    [bornOn("1985-03-01", "month", true), "Astrid Solberg was born around March 1985."],
  ];
  for (const [value, expected] of cases) {
    await withGraph(async ({ user, astrid, source, fact }) => {
      const s = await source("statement");
      await fact(astrid.id, "born_on", value, "confirmed", [s.id]);
      const answer = await ask(user.id, { name: "Astrid" }, "born_on");
      assert.equal(answer.text, `${expected} Source: your message of 5 December 2026.`);
    });
  }
});

test("places: birthplace and residence, and the owner as subject", async () => {
  await withGraph(async ({ user, self, astrid, source, fact }) => {
    const s = await source("statement");
    await fact(astrid.id, "born_in", { place: "Bergen" }, "confirmed", [s.id]);
    await fact(self.id, "lives_in", { place: "Tromsø" }, "confirmed", [s.id]);
    assert.equal((await ask(user.id, { name: "Astrid" }, "born_in")).text, "Astrid Solberg was born in Bergen. Source: your message of 5 December 2026.");
    assert.equal((await ask(user.id, { self: true }, "lives_in")).text, "You live in Tromsø. Source: your message of 5 December 2026.");
  });
});

test("one fact backed by two sources cites both, oldest first", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    const later = await source("again", new Date("2026-12-05T10:00:00.000Z"));
    const first = await source("first", new Date("2026-11-20T10:00:00.000Z"), "conversation");
    await fact(astrid.id, "born_in", { place: "Bergen" }, "confirmed", [later.id, first.id]);
    const answer = await ask(user.id, { name: "Astrid" }, "born_in");
    assert.equal(answer.text, "Astrid Solberg was born in Bergen. Sources: your conversation of 20 November 2026; your message of 5 December 2026.");
    assert.deepEqual(answer.citations.map((c) => c.id), [first.id, later.id]);
  });
});

test("a confirmed entity attribute answers, citing the person's page; no fact rows needed", async () => {
  await withGraph(async ({ user, astrid }) => {
    await prisma.entity.update({ where: { id: astrid.id }, data: { birthDate: new Date("1985-03-03T00:00:00.000Z") } });
    const answer = await ask(user.id, { name: "Astrid Solberg" }, "born_on");
    assert.equal(answer.path, "operations");
    assert.equal(answer.text, "Astrid Solberg was born on 3 March 1985. Source: Astrid Solberg's person page.");
    assert.deepEqual(answer.citations, [{ kind: "entity", id: astrid.id, name: "Astrid Solberg" }]);
    assert.deepEqual(answer.factIds, [`entity:${astrid.id}:born_on`]);
  });
});

test("when neither facts nor entity attributes answer, the question falls through to the old path", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    const s = await source("statement");
    await fact(astrid.id, "born_in", { place: "Bergen" }, "rejected", [s.id]);
    assert.deepEqual(await ask(user.id, { name: "Astrid" }, "born_on"), { path: "fall_through", reason: "no confirmed or proposed value" });
    assert.deepEqual(await ask(user.id, { name: "Astrid" }, "born_in"), { path: "fall_through", reason: "no confirmed or proposed value" });
    assert.deepEqual(await ask(user.id, { name: "Hallvard" }, "born_in"), { path: "fall_through", reason: "subject not found" });
  });
});

test("only a proposed value: not recorded, with the proposal shown as unconfirmed", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    const s = await source("Astrid was born on 4 March 1985.");
    await fact(astrid.id, "born_on", bornOn("1985-03-04"), "proposed", [s.id]);
    const answer = await ask(user.id, { name: "Astrid" }, "born_on");
    assert.equal(answer.path, "operations");
    assert.equal(answer.text, "Astrid Solberg's birth date is not recorded. Unconfirmed: born on 4 March 1985 (your message of 5 December 2026, not confirmed yet).");
    assert.deepEqual(answer.factIds, []);
  });
});

test("a confirmed answer still mentions a pending different proposal as unconfirmed; rejected ones never appear", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    await prisma.entity.update({ where: { id: astrid.id }, data: { birthDate: new Date("1985-03-03T00:00:00.000Z") } });
    const s = await source("Astrid was born on 4 March 1985.");
    await fact(astrid.id, "born_on", bornOn("1985-03-04"), "proposed", [s.id]);
    await fact(astrid.id, "born_on", bornOn("1985-03-09"), "rejected", [s.id]);
    const answer = await ask(user.id, { name: "Astrid" }, "born_on");
    assert.equal(answer.text, "Astrid Solberg was born on 3 March 1985. Source: Astrid Solberg's person page. Unconfirmed: born on 4 March 1985 (your message of 5 December 2026, not confirmed yet).");
  });
});

test("two confirmed values that disagree are shown as a conflict, never resolved", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    await prisma.entity.update({ where: { id: astrid.id }, data: { birthDate: new Date("1985-03-03T00:00:00.000Z") } });
    const s = await source("statement");
    await fact(astrid.id, "born_on", bornOn("1985-03-04"), "confirmed", [s.id]);
    const answer = await ask(user.id, { name: "Astrid" }, "born_on");
    assert.equal(answer.path, "operations");
    assert.equal(answer.text, "Two confirmed values for Astrid Solberg's birth date disagree: 3 March 1985 (Astrid Solberg's person page) and 4 March 1985 (your message of 5 December 2026). Tell me which is right.");
    assert.equal(answer.conflict, true);
  });
});

test("an ambiguous name asks instead of guessing", async () => {
  await withGraph(async ({ user }) => {
    await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Berg", aliases: ["Astrid"] } });
    const answer = await ask(user.id, { name: "Astrid" }, "born_on");
    assert.equal(answer.path, "clarify");
    assert.equal(answer.text, "Which Astrid do you mean: Astrid Berg or Astrid Solberg?");
    assert.deepEqual(answer.options.map((o) => o.name), ["Astrid Berg", "Astrid Solberg"]);
  });
});

test("kin words resolve through confirmed kind and links; two matches ask", async () => {
  await withGraph(async ({ user, self, astrid, source, fact }) => {
    const s = await source("statement");
    await fact(astrid.id, "born_in", { place: "Bergen" }, "confirmed", [s.id]);
    assert.equal((await ask(user.id, { kin: "sister" }, "born_in")).text, "Astrid Solberg was born in Bergen. Source: your message of 5 December 2026.");
    // A generic word uses confirmed links to the owner; a suggested link does not count.
    const linkTo = (toId, status) => prisma.relationship.create({ data: { userId: user.id, fromKind: "entity", fromId: self.id, toKind: "entity", toId, type: "sibling_of", category: "family", status, source: "test" } });
    await linkTo(astrid.id, "confirmed");
    const brother = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Erik Solberg", kind: "brother" } });
    await linkTo(brother.id, "suggested");
    assert.equal((await ask(user.id, { kin: "sibling" }, "born_in")).text, "Astrid Solberg was born in Bergen. Source: your message of 5 December 2026.");
    await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Kari Solberg", kind: "sister" } });
    const answer = await ask(user.id, { kin: "sister" }, "born_in");
    assert.equal(answer.path, "clarify");
    assert.equal(answer.text, "Which sister do you mean: Astrid Solberg or Kari Solberg?");
  });
});

test("a plan may name its subject by entity id (pinned by the understand guards); only a confirmed person counts", async () => {
  await withGraph(async ({ user, astrid, source, fact }) => {
    const s = await source("statement");
    await fact(astrid.id, "born_in", { place: "Bergen" }, "confirmed", [s.id]);
    assert.equal((await ask(user.id, { id: astrid.id }, "born_in")).text, "Astrid Solberg was born in Bergen. Source: your message of 5 December 2026.");
    const proposed = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Sigrid", attributes: { truthStatus: "proposed" } } });
    assert.equal((await ask(user.id, { id: proposed.id }, "born_in")).reason, "subject not found");
    assert.equal((await ask(user.id, { id: "not-an-id" }, "born_in")).reason, "subject not found");
  });
});

test("a proposed, merged or archived person is never a subject", async () => {
  await withGraph(async ({ user, source, fact }) => {
    const s = await source("statement");
    const proposed = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Sigrid", attributes: { truthStatus: "proposed" } } });
    await fact(proposed.id, "born_in", { place: "Bergen" }, "confirmed", [s.id]);
    await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Liv", status: "archived" } });
    assert.equal((await ask(user.id, { name: "Sigrid" }, "born_in")).reason, "subject not found");
    assert.equal((await ask(user.id, { name: "Liv" }, "born_in")).reason, "subject not found");
  });
});
