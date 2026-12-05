// Ticket 02, confirmation boundary (CONTEXT.md "Confirmation tiers", ADR 0002/0008).
// recordProposals: every message the new path sees becomes a stored source; the understand step's proposals become
//   `proposed` facts citing it. A new person stays a mention on the fact: no entity exists until it is confirmed.
// confirmCard: one card per source. Ticked -> confirmed, unticked -> rejected, dismiss -> all rejected. A proposal
//   that contradicts a confirmed value stays proposed as a conflict (resolving it is ticket 13).
// Deterministic: no model here. Readonly requests may build a card but never write.
import { prisma } from "../../prisma.js";
import { isReadonly, ReadonlyError } from "../../readonly.js";
import { entityAttributeFacts } from "../domain/shape.js";

export class ConfirmError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "ConfirmError";
    this.statusCode = statusCode;
  }
}

// Two values are the same fact when this key matches (the original wording is evidence, not identity).
export function valueKey(predicate, value = {}) {
  if (predicate === "born_on" || predicate === "died_on") return `${value.date}|${value.precision}|${value.approximate === true}`;
  if (value.place !== undefined) return String(value.place).trim().toLocaleLowerCase();
  return JSON.stringify(value);
}

// Confirmed values for one subject and predicate: confirmed facts, then the entity's own confirmed attributes.
async function confirmedFor(userId, subjectId, predicate) {
  const facts = await prisma.fact.findMany({ where: { userId, subjectKind: "entity", subjectId, predicate, truthStatus: "confirmed" }, orderBy: { createdAt: "asc" } });
  const entity = await prisma.entity.findFirst({ where: { id: subjectId, userId } });
  return [...facts, ...(entity ? entityAttributeFacts(entity).filter((fact) => fact.predicate === predicate) : [])];
}

/**
 * @param {string} userId
 * @param {{ rawContent: string, channel?: string, contentType?: string }} input
 * @param {Array<{ predicate: string, subject: { entityId?: string, newPerson?: { name: string } }, value: object, evidenceText: string }>} proposals
 */
export async function recordProposals(userId, input, proposals) {
  const rawContent = String(input?.rawContent ?? "");
  const readonly = isReadonly();
  const planned = [];
  const already = [];
  const people = new Map();
  for (const proposal of proposals) {
    const { predicate, subject = {}, value, evidenceText } = proposal;
    if (!evidenceText || !rawContent.includes(evidenceText)) throw new ConfirmError(400, "proposal evidence is not in the source");
    if (subject.entityId) {
      if (!people.has(subject.entityId)) {
        const entity = await prisma.entity.findFirst({ where: { id: subject.entityId, userId, entityType: "person" }, select: { id: true, name: true } });
        if (!entity) throw new ConfirmError(400, "proposal subject is not one of this user's people");
        people.set(entity.id, entity);
      }
      const confirmed = await confirmedFor(userId, subject.entityId, predicate);
      const same = confirmed.find((fact) => valueKey(predicate, fact.value) === valueKey(predicate, value));
      if (same) { already.push({ predicate, subjectId: subject.entityId, subjectName: people.get(subject.entityId).name, value: same.value, factId: same.id }); continue; }
      planned.push({ predicate, value, evidenceText, subjectKind: "entity", subjectId: subject.entityId, subjectName: people.get(subject.entityId).name, conflictsWith: confirmed.map((fact) => fact.id) });
    } else if (subject.newPerson?.name) {
      const name = String(subject.newPerson.name).trim();
      planned.push({ predicate, value, evidenceText, subjectKind: "mention", subjectId: `mention:${name.toLocaleLowerCase()}`, subjectName: name, mention: { name }, conflictsWith: [] });
    } else {
      throw new ConfirmError(400, "proposal has no subject");
    }
  }

  const itemOf = (plan, id) => ({
    id,
    predicate: plan.predicate,
    subjectId: plan.subjectKind === "entity" ? plan.subjectId : null,
    subjectName: plan.subjectName,
    value: plan.value,
    evidenceText: plan.evidenceText,
    status: plan.conflictsWith.length ? "conflict" : "proposed",
    conflictsWith: plan.conflictsWith,
  });

  if (readonly) {
    return { readonly: true, source: null, card: { sourceId: null, items: planned.map((plan, index) => itemOf(plan, `readonly-${index + 1}`)), already } };
  }

  return prisma.$transaction(async (tx) => {
    const source = await tx.source.create({
      data: { userId, rawContent, contentType: input.contentType || "text", channel: input.channel || "manual" },
    });
    const items = [];
    for (const plan of planned) {
      const attributes = { via: "understand_v2" };
      if (plan.mention) attributes.mention = plan.mention;
      if (plan.conflictsWith.length) attributes.conflictsWith = plan.conflictsWith;
      const fact = await tx.fact.create({
        data: {
          userId,
          predicate: plan.predicate,
          subjectKind: plan.subjectKind,
          subjectId: plan.subjectId,
          value: plan.value,
          truthStatus: "proposed",
          evidenceText: plan.evidenceText,
          sourceIds: [source.id],
          attributes,
        },
      });
      items.push(itemOf(plan, fact.id));
    }
    return { readonly: false, source, card: { sourceId: source.id, items, already } };
  });
}

/**
 * @param {string} userId
 * @param {string} sourceId
 * @param {{ selectedIds?: string[], dismiss?: boolean }} action
 */
export async function confirmCard(userId, sourceId, action = {}) {
  if (isReadonly()) throw new ReadonlyError("confirm a card");
  const source = await prisma.source.findFirst({ where: { id: String(sourceId || ""), userId }, select: { id: true } });
  if (!source) throw new ConfirmError(404, "No such card.");
  const rows = await prisma.fact.findMany({ where: { userId, truthStatus: "proposed", sourceIds: { has: source.id } }, orderBy: { createdAt: "asc" } });
  const open = rows.filter((row) => !row.attributes?.cardAnsweredAt);
  if (!open.length) throw new ConfirmError(409, "This card was already answered.");
  const selected = new Set(action.dismiss ? [] : Array.isArray(action.selectedIds) ? action.selectedIds : []);
  const openIds = new Set(open.map((row) => row.id));
  if ([...selected].some((id) => !openIds.has(id))) throw new ConfirmError(400, "That item is not on this card.");

  const answeredAt = new Date().toISOString();
  return prisma.$transaction(async (tx) => {
    const created = new Map();
    let confirmed = 0, rejected = 0, conflicts = 0;
    for (const row of open) {
      const ticked = selected.has(row.id);
      const conflict = Array.isArray(row.attributes?.conflictsWith) && row.attributes.conflictsWith.length > 0;
      const data = { attributes: { ...row.attributes, cardAnsweredAt: answeredAt } };
      if (ticked && conflict) {
        conflicts++;
      } else if (ticked) {
        data.truthStatus = "confirmed";
        confirmed++;
        if (row.subjectKind === "mention") {
          let entity = created.get(row.subjectId);
          if (!entity) {
            entity = await tx.entity.create({
              data: { userId, entityType: "person", name: row.attributes.mention.name, attributes: { truthStatus: "confirmed", sourceIds: [source.id] } },
            });
            created.set(row.subjectId, entity);
          }
          data.subjectKind = "entity";
          data.subjectId = entity.id;
        }
      } else {
        data.truthStatus = "rejected";
        rejected++;
      }
      const { count } = await tx.fact.updateMany({ where: { id: row.id, userId, truthStatus: "proposed" }, data });
      if (count !== 1) throw new ConfirmError(409, "This card changed while it was being answered.");
    }
    return { confirmed, rejected, conflicts, entitiesCreated: [...created.values()].map((entity) => ({ id: entity.id, name: entity.name })) };
  });
}
