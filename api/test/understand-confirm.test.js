// Ticket 02, confirmation boundary (exact): proposals in + the owner's action in -> graph state out.
// No model: the proposal set is fixed, as the understand step would return it after its guards.
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../src/prisma.js";
import { runReadonly } from "../src/readonly.js";
import { confirmCard, recordProposals } from "../src/services/confirm/proposals.js";

test.after(async () => {
  await prisma.$disconnect();
});

const born = (date, precision = "day", text = date) => ({ date, precision, approximate: false, text });

async function withUser(fn) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const user = await prisma.user.create({ data: { email: `confirm-${stamp}@example.com`, handle: `confirm${stamp}`, name: "Ingrid Solberg" } });
  try {
    const sister = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Solberg", kind: "sister" } });
    await fn({ user, sister });
  } finally {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
  }
}

const statement = "Astrid was born on 3 March 1985 in Bergen, and my friend Oda was born in Tromsø.";
const proposalSet = (sister) => [
  { predicate: "born_on", subject: { entityId: sister.id }, value: born("1985-03-03", "day", "3 March 1985"), evidenceText: "Astrid was born on 3 March 1985" },
  { predicate: "born_in", subject: { entityId: sister.id }, value: { place: "Bergen" }, evidenceText: "in Bergen" },
  { predicate: "born_in", subject: { newPerson: { name: "Oda" } }, value: { place: "Tromsø" }, evidenceText: "Oda was born in Tromsø" },
];
const facts = (userId) => prisma.fact.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });

test("intake stores the source and only proposed facts citing it; a new person is not an entity yet", async () => {
  await withUser(async ({ user, sister }) => {
    const { source, card } = await recordProposals(user.id, { rawContent: statement }, proposalSet(sister));
    const stored = await prisma.source.findUnique({ where: { id: source.id } });
    assert.equal(stored.rawContent, statement);
    assert.equal(stored.channel, "manual");
    assert.equal(stored.status, "stored");
    const rows = await facts(user.id);
    assert.equal(rows.length, 3);
    for (const row of rows) {
      assert.equal(row.truthStatus, "proposed");
      assert.deepEqual(row.sourceIds, [source.id]);
      assert.ok(row.evidenceText && statement.includes(row.evidenceText));
    }
    const mention = rows.find((row) => row.subjectKind === "mention");
    assert.equal(mention.attributes.mention.name, "Oda");
    assert.equal(await prisma.entity.count({ where: { userId: user.id, name: "Oda" } }), 0);
    assert.equal(card.sourceId, source.id);
    assert.deepEqual(card.items.map((item) => item.status), ["proposed", "proposed", "proposed"]);
    assert.deepEqual(card.items.map((item) => item.id).sort(), rows.map((row) => row.id).sort());
    assert.deepEqual(card.already, []);
  });
});

test("ticking every item confirms the facts and creates the new person, confirmed, citing the source", async () => {
  await withUser(async ({ user, sister }) => {
    const { source, card } = await recordProposals(user.id, { rawContent: statement }, proposalSet(sister));
    const result = await confirmCard(user.id, source.id, { selectedIds: card.items.map((item) => item.id) });
    assert.deepEqual({ confirmed: result.confirmed, rejected: result.rejected }, { confirmed: 3, rejected: 0 });
    const oda = await prisma.entity.findFirst({ where: { userId: user.id, name: "Oda" } });
    assert.equal(oda.entityType, "person");
    assert.equal(oda.attributes.truthStatus, "confirmed");
    assert.deepEqual(oda.attributes.sourceIds, [source.id]);
    const rows = await facts(user.id);
    assert.ok(rows.every((row) => row.truthStatus === "confirmed" && row.sourceIds.includes(source.id)));
    const odaFact = rows.find((row) => row.value.place === "Tromsø");
    assert.deepEqual([odaFact.subjectKind, odaFact.subjectId], ["entity", oda.id]);
  });
});

test("unticked items are rejected; a new person with no ticked fact is never created", async () => {
  await withUser(async ({ user, sister }) => {
    const { source, card } = await recordProposals(user.id, { rawContent: statement }, proposalSet(sister));
    const keep = card.items.find((item) => item.predicate === "born_on").id;
    const result = await confirmCard(user.id, source.id, { selectedIds: [keep] });
    assert.deepEqual({ confirmed: result.confirmed, rejected: result.rejected }, { confirmed: 1, rejected: 2 });
    const rows = await facts(user.id);
    assert.deepEqual(rows.map((row) => [row.predicate, row.truthStatus]).sort(), [["born_in", "rejected"], ["born_in", "rejected"], ["born_on", "confirmed"]]);
    assert.equal(await prisma.entity.count({ where: { userId: user.id, name: "Oda" } }), 0);
  });
});

test("dismissing the card rejects every item and keeps the source", async () => {
  await withUser(async ({ user, sister }) => {
    const { source } = await recordProposals(user.id, { rawContent: statement }, proposalSet(sister));
    const result = await confirmCard(user.id, source.id, { dismiss: true });
    assert.deepEqual({ confirmed: result.confirmed, rejected: result.rejected }, { confirmed: 0, rejected: 3 });
    assert.ok((await facts(user.id)).every((row) => row.truthStatus === "rejected"));
    assert.equal((await prisma.source.findUnique({ where: { id: source.id } })).status, "stored");
  });
});

test("a source with nothing understood is still stored, with an empty card", async () => {
  await withUser(async ({ user }) => {
    const { source, card } = await recordProposals(user.id, { rawContent: "What a long week." }, []);
    assert.ok(await prisma.source.findUnique({ where: { id: source.id } }));
    assert.deepEqual([card.items, card.already], [[], []]);
    assert.equal(await prisma.fact.count({ where: { userId: user.id } }), 0);
  });
});

test("confirming twice, another user's card, or an unknown item is refused and changes nothing", async () => {
  await withUser(async ({ user, sister }) => {
    const { source, card } = await recordProposals(user.id, { rawContent: statement }, proposalSet(sister));
    const ids = card.items.map((item) => item.id);
    await withUser(async ({ user: other }) => {
      await assert.rejects(confirmCard(other.id, source.id, { selectedIds: ids }), (err) => err.statusCode === 404);
    });
    await assert.rejects(confirmCard(user.id, source.id, { selectedIds: [ids[0], "not-a-card-item"] }), (err) => err.statusCode === 400);
    assert.ok((await facts(user.id)).every((row) => row.truthStatus === "proposed"));
    await confirmCard(user.id, source.id, { selectedIds: ids });
    const before = await facts(user.id);
    await assert.rejects(confirmCard(user.id, source.id, { dismiss: true }), (err) => err.statusCode === 409);
    assert.deepEqual((await facts(user.id)).map((row) => row.truthStatus), before.map((row) => row.truthStatus));
  });
});

test("a readonly request returns the card but writes nothing, and cannot confirm", async () => {
  await withUser(async ({ user, sister }) => {
    const { source, card, readonly } = await runReadonly(() => recordProposals(user.id, { rawContent: statement }, proposalSet(sister)));
    assert.equal(readonly, true);
    assert.equal(source, null);
    assert.equal(card.items.length, 3);
    assert.equal(await prisma.source.count({ where: { userId: user.id } }), 0);
    assert.equal(await prisma.fact.count({ where: { userId: user.id } }), 0);
    await assert.rejects(runReadonly(() => confirmCard(user.id, "any", { dismiss: true })), (err) => err.statusCode === 409);
  });
});

test("an identical confirmed fact is not proposed again; a different confirmed value stays proposed as a conflict", async () => {
  await withUser(async ({ user, sister }) => {
    const first = await recordProposals(user.id, { rawContent: "Astrid was born in Bergen." }, [
      { predicate: "born_in", subject: { entityId: sister.id }, value: { place: "Bergen" }, evidenceText: "Astrid was born in Bergen" },
    ]);
    await confirmCard(user.id, first.source.id, { selectedIds: first.card.items.map((item) => item.id) });
    const recorded = (await facts(user.id))[0];

    const second = await recordProposals(user.id, { rawContent: "Astrid was born in bergen on 4 March 1985." }, [
      { predicate: "born_in", subject: { entityId: sister.id }, value: { place: "bergen" }, evidenceText: "Astrid was born in bergen" },
      { predicate: "born_on", subject: { entityId: sister.id }, value: born("1985-03-04", "day", "4 March 1985"), evidenceText: "on 4 March 1985" },
    ]);
    assert.deepEqual(second.card.already.map((item) => [item.predicate, item.factId]), [["born_in", recorded.id]]);
    assert.equal(second.card.items.length, 1);

    const third = await recordProposals(user.id, { rawContent: "Astrid was born in Oslo." }, [
      { predicate: "born_in", subject: { entityId: sister.id }, value: { place: "Oslo" }, evidenceText: "Astrid was born in Oslo" },
    ]);
    const [conflict] = third.card.items;
    assert.equal(conflict.status, "conflict");
    assert.deepEqual(conflict.conflictsWith, [recorded.id]);
    const result = await confirmCard(user.id, third.source.id, { selectedIds: [conflict.id] });
    assert.deepEqual({ confirmed: result.confirmed, conflicts: result.conflicts }, { confirmed: 0, conflicts: 1 });
    const after = await prisma.fact.findUnique({ where: { id: conflict.id } });
    assert.equal(after.truthStatus, "proposed");
    assert.deepEqual(after.attributes.conflictsWith, [recorded.id]);
    assert.equal((await prisma.fact.findUnique({ where: { id: recorded.id } })).truthStatus, "confirmed");
  });
});

test("a confirmed entity birth date counts as recorded: same day is already recorded, another day is a conflict", async () => {
  await withUser(async ({ user, sister }) => {
    await prisma.entity.update({ where: { id: sister.id }, data: { birthDate: new Date("1985-03-03T00:00:00.000Z") } });
    const same = await recordProposals(user.id, { rawContent: "Astrid was born on 3 March 1985." }, [
      { predicate: "born_on", subject: { entityId: sister.id }, value: born("1985-03-03", "day", "3 March 1985"), evidenceText: "Astrid was born on 3 March 1985" },
    ]);
    assert.deepEqual(same.card.already.map((item) => item.factId), [`entity:${sister.id}:born_on`]);
    assert.equal(same.card.items.length, 0);
    const other = await recordProposals(user.id, { rawContent: "Astrid was born on 4 March 1985." }, [
      { predicate: "born_on", subject: { entityId: sister.id }, value: born("1985-03-04", "day", "4 March 1985"), evidenceText: "Astrid was born on 4 March 1985" },
    ]);
    assert.equal(other.card.items[0].status, "conflict");
    assert.deepEqual(other.card.items[0].conflictsWith, [`entity:${sister.id}:born_on`]);
    await confirmCard(user.id, other.source.id, { selectedIds: [other.card.items[0].id] });
    assert.equal((await prisma.entity.findUnique({ where: { id: sister.id } })).birthDate.toISOString().slice(0, 10), "1985-03-03");
  });
});

test("a proposed entity's birth date does not count as recorded", async () => {
  await withUser(async ({ user }) => {
    const proposed = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Sigrid", birthDate: new Date("1970-05-05T00:00:00.000Z"), attributes: { truthStatus: "proposed" } } });
    const { card } = await recordProposals(user.id, { rawContent: "Sigrid was born on 6 May 1970." }, [
      { predicate: "born_on", subject: { entityId: proposed.id }, value: born("1970-05-06", "day", "6 May 1970"), evidenceText: "Sigrid was born on 6 May 1970" },
    ]);
    assert.deepEqual([card.items[0].status, card.already.length], ["proposed", 0]);
  });
});
