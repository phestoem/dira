import assert from "node:assert/strict";
import test from "node:test";
import {
  entityAttributeFacts,
  presentEntity,
  presentEvent,
  presentFact,
  presentLink,
  presentSource,
  TRUTH,
  LIFECYCLE,
} from "../src/services/domain/shape.js";

test("presentEvent maps legacy status into truth and lifecycle axes", () => {
  const planned = presentEvent({
    id: "e1",
    title: "Trip",
    status: "planned",
    occurredAt: new Date("2024-03-01"),
    datePrecision: "month",
  });
  assert.equal(planned.truthStatus, TRUTH.confirmed);
  assert.equal(planned.lifecycleStatus, LIFECYCLE.planned);
  assert.equal(planned.happenedAt.precision, "month");

  const done = presentEvent({ id: "e2", title: "Paid", status: "completed" });
  assert.equal(done.lifecycleStatus, LIFECYCLE.done);

  const explicit = presentEvent({
    id: "e3",
    title: "Extracted",
    status: "active",
    truthStatus: "proposed",
    lifecycleStatus: "in_progress",
  });
  assert.equal(explicit.truthStatus, TRUTH.proposed);
  assert.equal(explicit.lifecycleStatus, LIFECYCLE.in_progress);
});

test("presentEvent reads archived as visibility, not as lifecycle done", () => {
  const archived = presentEvent({ id: "e4", title: "Removed note", status: "archived" });
  assert.equal(archived.visibility, "archived");
  assert.equal(archived.lifecycleStatus, null);

  const archivedExplicit = presentEvent({ id: "e5", title: "Removed trip", status: "archived", lifecycleStatus: "planned" });
  assert.equal(archivedExplicit.visibility, "archived");
  assert.equal(archivedExplicit.lifecycleStatus, LIFECYCLE.planned);

  assert.equal(presentEvent({ id: "e6", title: "Kept", status: "planned" }).visibility, "normal");
});

test("presentEvent does not read legacy active as in_progress", () => {
  const pastOneOff = presentEvent({ id: "e7", title: "Paid a bill", status: "active", occurredAt: new Date("2021-05-31") });
  assert.equal(pastOneOff.lifecycleStatus, null);
  assert.equal(presentEvent({ id: "e8", title: "Paused", status: "dormant" }).lifecycleStatus, null);

  const migrated = presentEvent({ id: "e9", title: "Building", status: "active", lifecycleStatus: "in_progress" });
  assert.equal(migrated.lifecycleStatus, LIFECYCLE.in_progress);
});

test("presentLink maps suggested to proposed and keeps superseded", () => {
  assert.equal(
    presentLink({ id: "r1", status: "suggested", type: "sibling_of", fromKind: "entity", fromId: "a", toKind: "entity", toId: "b" }).truthStatus,
    TRUTH.proposed,
  );
  assert.equal(
    presentLink({ id: "r2", status: "confirmed", type: "spouse_of", fromKind: "entity", fromId: "a", toKind: "entity", toId: "b" }).truthStatus,
    TRUTH.confirmed,
  );
  assert.equal(
    presentLink({ id: "r3", status: "superseded", type: "related_to", fromKind: "entity", fromId: "a", toKind: "entity", toId: "b" }).truthStatus,
    TRUTH.superseded,
  );
});

test("presentSource dual-reads Source rows and legacy intake rows", () => {
  const native = presentSource({
    id: "s1",
    rawContent: "hello",
    receivedAt: new Date("2024-01-02T10:00:00Z"),
    visibility: "normal",
    status: "stored",
  });
  assert.equal(native.kind, "source");
  assert.equal(native.visibility, "normal");
  assert.equal(native.status, "stored");

  const queue = presentSource({
    id: "q1",
    rawContent: "from queue",
    contentType: "text",
    source: "manual",
    createdAt: new Date("2024-01-03T12:00:00Z"),
    processingStatus: "understood",
  });
  assert.equal(queue.kind, "source");
  assert.equal(queue.legacyFrom, "input_queue");
  assert.ok(queue.receivedAt);

  const diary = presentSource({
    id: "d1",
    rawContent: "sealed thoughts",
    createdAt: new Date("2024-01-04T08:00:00Z"),
    isPrivate: true,
  });
  assert.equal(diary.visibility, "sealed");
  assert.equal(diary.legacyFrom, "diary_entry");
});

test("presentEntity exposes merged survivor pointer", () => {
  const entity = presentEntity({
    id: "p1",
    name: "Ada",
    entityType: "person",
    status: "merged",
    mergedIntoId: "p0",
  });
  assert.equal(entity.status, "merged");
  assert.equal(entity.mergedIntoId, "p0");
});

test("presentFact requires truth status and source citations", () => {
  const fact = presentFact({
    id: "f1",
    predicate: "owns",
    subjectKind: "entity",
    subjectId: "self",
    objectKind: "entity",
    objectId: "plot",
    truthStatus: "proposed",
    evidenceText: "I own the plot",
    sourceIds: ["s1"],
  });
  assert.equal(fact.truthStatus, TRUTH.proposed);
  assert.deepEqual(fact.sourceIds, ["s1"]);
  assert.equal(fact.evidenceText, "I own the plot");
});

test("a confirmed entity's dates and kind read as confirmed facts citing the entity", () => {
  const facts = entityAttributeFacts({
    id: "p1", name: "Astrid", entityType: "person", kind: "sister", status: "active",
    birthDate: new Date("1985-03-03T00:00:00.000Z"), deathDate: null, attributes: {},
  });
  assert.deepEqual(facts.map((fact) => [fact.id, fact.predicate, fact.truthStatus]), [
    ["entity:p1:born_on", "born_on", "confirmed"],
    ["entity:p1:kind", "kind", "confirmed"],
  ]);
  assert.deepEqual(facts[0].value, { date: "1985-03-03", precision: "day", approximate: false });
  assert.deepEqual(facts[0].citesEntity, { id: "p1", name: "Astrid" });
  assert.deepEqual(facts[0].sourceIds, []);
  assert.deepEqual(facts[1].value, { kind: "sister" });
});

test("a proposed, rejected, merged or archived entity yields no confirmed facts", () => {
  const base = { id: "p2", name: "Oda", entityType: "person", birthDate: new Date("1990-01-01T00:00:00.000Z"), status: "active", attributes: {} };
  assert.deepEqual(entityAttributeFacts({ ...base, attributes: { truthStatus: "proposed" } }), []);
  assert.deepEqual(entityAttributeFacts({ ...base, attributes: { truthStatus: "rejected" } }), []);
  assert.deepEqual(entityAttributeFacts({ ...base, mergedIntoId: "p1" }), []);
  assert.deepEqual(entityAttributeFacts({ ...base, status: "archived" }), []);
  assert.equal(entityAttributeFacts({ ...base, attributes: { truthStatus: "confirmed" } }).length, 1);
});
