// lookup + cite_sources (ticket 02). Pure code over the graph:
// lookup: the confirmed values of one predicate for one subject (confirmed facts and the entity's own confirmed
//   attributes, grouped by value), plus pending proposals with a different value. Rejected/superseded never appear.
// citeSources: the sources (oldest first) and entity pages behind a set of facts.
import { prisma } from "../../prisma.js";
import { entityAttributeFacts, presentFact, TRUTH } from "../domain/shape.js";
import { valueKey } from "../confirm/proposals.js";

function group(facts, predicate) {
  const groups = new Map();
  for (const fact of facts) {
    const key = valueKey(predicate, fact.value);
    if (!groups.has(key)) groups.set(key, { value: fact.value, facts: [] });
    groups.get(key).facts.push(fact);
  }
  return [...groups.values()];
}

/**
 * @returns {Promise<{ confirmed: Array<{ value: object, facts: object[] }>, proposed: Array<{ value: object, facts: object[] }> }>}
 */
export async function lookup(userId, subjectId, predicate) {
  const rows = await prisma.fact.findMany({
    where: { userId, subjectKind: "entity", subjectId, predicate, truthStatus: { in: [TRUTH.confirmed, TRUTH.proposed] } },
    orderBy: { createdAt: "asc" },
  });
  const facts = rows.map(presentFact);
  const entity = await prisma.entity.findFirst({ where: { id: subjectId, userId } });
  const attributes = entity ? entityAttributeFacts(entity).filter((fact) => fact.predicate === predicate) : [];
  const confirmed = group([...attributes, ...facts.filter((fact) => fact.truthStatus === TRUTH.confirmed)], predicate);
  const known = new Set(confirmed.map((g) => valueKey(predicate, g.value)));
  const proposed = group(facts.filter((fact) => fact.truthStatus === TRUTH.proposed), predicate).filter((g) => !known.has(valueKey(predicate, g.value)));
  return { confirmed, proposed };
}

/**
 * @returns {Promise<Array<{ kind: "entity", id: string, name: string } | { kind: "source", id: string, channel: string|null, receivedAt: string }>>}
 */
export async function citeSources(userId, facts) {
  const entities = new Map();
  for (const fact of facts) if (fact.citesEntity) entities.set(fact.citesEntity.id, { kind: "entity", id: fact.citesEntity.id, name: fact.citesEntity.name });
  const ids = [...new Set(facts.flatMap((fact) => fact.sourceIds || []))];
  const sources = ids.length
    ? await prisma.source.findMany({ where: { userId, id: { in: ids } }, select: { id: true, channel: true, receivedAt: true }, orderBy: { receivedAt: "asc" } })
    : [];
  return [...entities.values(), ...sources.map((s) => ({ kind: "source", id: s.id, channel: s.channel ?? null, receivedAt: s.receivedAt.toISOString() }))];
}
