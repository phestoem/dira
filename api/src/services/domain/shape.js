/**
 * Stage 0.5 dual-read adapters.
 * Present the settled domain shape (CONTEXT.md / ADR 0006–0009)
 * while legacy rows still use older columns.
 */

export const TRUTH = Object.freeze({
  proposed: "proposed",
  confirmed: "confirmed",
  rejected: "rejected",
  superseded: "superseded",
});

export const LIFECYCLE = Object.freeze({
  planned: "planned",
  in_progress: "in_progress",
  done: "done",
  cancelled: "cancelled",
});

const TRUTH_SET = new Set(Object.values(TRUTH));
const LIFECYCLE_SET = new Set(Object.values(LIFECYCLE));

/**
 * @param {object} row Event row (legacy and/or expanded)
 */
export function presentEvent(row) {
  if (!row || typeof row !== "object") throw new Error("event row required");
  const truthStatus = pickTruth(row.truthStatus) || legacyEventTruth(row.status);
  // Archived is visibility (hidden from lists), not a lifecycle step: an archived event has no lifecycle unless one was set.
  const visibility = String(row.status || "").trim().toLowerCase() === "archived" ? "archived" : "normal";
  const lifecycleStatus = pickLifecycle(row.lifecycleStatus) || legacyEventLifecycle(row.status);
  return {
    kind: "event",
    id: row.id,
    title: row.title || "",
    truthStatus,
    lifecycleStatus,
    visibility,
    happenedAt: presentHappenedAt(row),
    sourceIds: asIdList(row.sourceIds),
    evidenceText: textOrNull(row.evidenceText),
    legacyStatus: row.status ?? null,
  };
}

/**
 * @param {object} row Relationship row
 */
export function presentLink(row) {
  if (!row || typeof row !== "object") throw new Error("link row required");
  return {
    kind: "link",
    id: row.id,
    type: row.type || "",
    fromKind: row.fromKind,
    fromId: row.fromId,
    toKind: row.toKind,
    toId: row.toId,
    truthStatus: pickTruth(row.truthStatus) || legacyLinkTruth(row.status),
    evidenceText: textOrNull(row.evidenceText),
    sourceIds: asIdList(row.sourceIds),
    category: row.category || null,
    legacyStatus: row.status ?? null,
  };
}

/**
 * Dual-read: native Source, InputQueue, DiaryEntry, or Event-as-intake.
 * @param {object} row
 */
export function presentSource(row) {
  if (!row || typeof row !== "object") throw new Error("source row required");

  if (isDiaryRow(row)) {
    return {
      kind: "source",
      id: row.id,
      rawContent: String(row.rawContent || ""),
      receivedAt: row.occurredAt || row.createdAt || null,
      visibility: "sealed",
      status: row.status === "archived" ? "archived" : "stored",
      contentType: "text",
      legacyFrom: "diary_entry",
    };
  }

  if (isQueueRow(row)) {
    return {
      kind: "source",
      id: row.id,
      rawContent: String(row.rawContent || ""),
      receivedAt: row.createdAt || null,
      visibility: "normal",
      status: "stored",
      contentType: row.contentType || "text",
      channel: row.source || null,
      legacyFrom: "input_queue",
    };
  }

  return {
    kind: "source",
    id: row.id,
    rawContent: String(row.rawContent ?? row.fullText ?? row.rawInput ?? ""),
    receivedAt: row.receivedAt || row.createdAt || null,
    visibility: row.visibility === "sealed" ? "sealed" : "normal",
    status: row.status === "archived" ? "archived" : "stored",
    contentType: row.contentType || "text",
    legacyFrom: null,
  };
}

/**
 * @param {object} row Entity row
 */
export function presentEntity(row) {
  if (!row || typeof row !== "object") throw new Error("entity row required");
  const status = row.mergedIntoId ? "merged" : (row.status === "archived" ? "archived" : "active");
  return {
    kind: "entity",
    id: row.id,
    name: row.name || "",
    entityType: row.entityType || "other",
    status,
    mergedIntoId: row.mergedIntoId || null,
    isSelf: Boolean(row.isSelf),
  };
}

/**
 * @param {object} row Fact row (new shape)
 */
export function presentFact(row) {
  if (!row || typeof row !== "object") throw new Error("fact row required");
  const truthStatus = pickTruth(row.truthStatus);
  if (!truthStatus) throw new Error("fact.truthStatus required");
  return {
    kind: "fact",
    id: row.id,
    predicate: row.predicate || row.type || "",
    subjectKind: row.subjectKind,
    subjectId: row.subjectId,
    objectKind: row.objectKind || null,
    objectId: row.objectId || null,
    value: row.value ?? null,
    truthStatus,
    supersededById: row.supersededById || null,
    evidenceText: textOrNull(row.evidenceText),
    sourceIds: asIdList(row.sourceIds),
  };
}

/**
 * An entity counts as confirmed unless it was created as a proposal (attributes.truthStatus proposed/rejected/
 * superseded) or is merged or archived. Legacy entities carry no truth status and read as confirmed (01b).
 * @param {object} row Entity row
 */
export function isConfirmedEntity(row) {
  if (!row || typeof row !== "object") return false;
  const truth = pickTruth(row.attributes?.truthStatus);
  if (truth && truth !== TRUTH.confirmed) return false;
  return !row.mergedIntoId && row.status !== "archived" && row.status !== "merged";
}

/**
 * Decision (owner, 2026-12-05, ticket 02): a confirmed entity's own attributes are confirmed facts until cutover.
 * Birth/death dates (stored as whole days) and kind read as facts citing the entity (no source row behind them).
 * Entities created as proposals (attributes.truthStatus proposed/rejected), merged or archived yield nothing.
 * @param {object} row Entity row
 */
export function entityAttributeFacts(row) {
  if (!row || typeof row !== "object") throw new Error("entity row required");
  if (!isConfirmedEntity(row)) return [];
  const citesEntity = { id: row.id, name: row.name || "" };
  const fact = (predicate, value) => ({
    kind: "fact",
    id: `entity:${row.id}:${predicate}`,
    predicate,
    subjectKind: "entity",
    subjectId: row.id,
    objectKind: null,
    objectId: null,
    value,
    truthStatus: TRUTH.confirmed,
    supersededById: null,
    evidenceText: null,
    sourceIds: [],
    citesEntity,
  });
  const day = (date) => ({ date: new Date(date).toISOString().slice(0, 10), precision: "day", approximate: false });
  return [
    row.birthDate ? fact("born_on", day(row.birthDate)) : null,
    row.deathDate ? fact("died_on", day(row.deathDate)) : null,
    row.kind ? fact("kind", { kind: row.kind }) : null,
  ].filter(Boolean);
}

function presentHappenedAt(row) {
  const value = row.occurredAt || row.happenedAt || null;
  const precision = row.datePrecision || (value ? "day" : null);
  return {
    value,
    precision,
    approximate: Boolean(row.approximate),
    endsAt: row.endsAt || null,
  };
}

function pickTruth(value) {
  const text = String(value || "").trim().toLowerCase();
  return TRUTH_SET.has(text) ? text : null;
}

function pickLifecycle(value) {
  const text = String(value || "").trim().toLowerCase();
  return LIFECYCLE_SET.has(text) ? text : null;
}

function legacyEventTruth(status) {
  // Saved operational events are treated as confirmed until migrate (01b) rewrites auto-extracts.
  void status;
  return TRUTH.confirmed;
}

// Only explicit legacy statuses map to a lifecycle. Legacy "active" covers both past one-off happenings and ongoing
// work, and "archived" is visibility, so both read as unset (null) until 01b writes lifecycleStatus per event.
function legacyEventLifecycle(status) {
  const text = String(status || "").trim().toLowerCase();
  if (text === "planned") return LIFECYCLE.planned;
  if (text === "completed" || text === "done") return LIFECYCLE.done;
  if (text === "cancelled" || text === "canceled") return LIFECYCLE.cancelled;
  return null;
}

function legacyLinkTruth(status) {
  const text = String(status || "").trim().toLowerCase();
  if (text === "suggested" || text === "proposed") return TRUTH.proposed;
  if (text === "confirmed") return TRUTH.confirmed;
  if (text === "rejected") return TRUTH.rejected;
  if (text === "superseded") return TRUTH.superseded;
  return TRUTH.proposed;
}

function isDiaryRow(row) {
  return Array.isArray(row.understoodThemes) || typeof row.sharedWithAltimetrix === "boolean" || typeof row.isPrivate === "boolean";
}

function isQueueRow(row) {
  return typeof row.processingStatus === "string" || (row.contentType && row.source && !row.visibility && !row.title);
}

function asIdList(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string" && value.trim()) return [value.trim()];
  return [];
}

function textOrNull(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text || null;
}
