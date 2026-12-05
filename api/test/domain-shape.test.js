import assert from "node:assert/strict";
import test from "node:test";
import {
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
