// resolve_subjects (ticket 02): a plan's subject -> the confirmed person entities it can mean. Pure code over
// confirmed state: exact name or alias, the owner, or a kin word (specific words by confirmed kind, generic words by
// confirmed links to the owner). The caller asks when there is not exactly one match (zero wrong-person).
import { prisma } from "../../prisma.js";
import { isConfirmedEntity, presentLink, TRUTH } from "../domain/shape.js";

// Generic kin words follow confirmed links: [link type, direction from the owner's side].
const LINKED = {
  sibling: [["sibling_of", "either"]],
  spouse: [["spouse_of", "either"]],
  child: [["parent_of", "out"], ["child_of", "in"]],
  parent: [["parent_of", "in"], ["child_of", "out"]],
};
// Specific kin words carry gender, which lives in the entity's confirmed kind.
export const KINDS = new Set(["sister", "brother", "mother", "father", "daughter", "son", "wife", "husband"]);
export const GENERIC_KIN = Object.keys(LINKED);

const fold = (text) => String(text || "").trim().toLocaleLowerCase();

async function confirmedPeople(userId) {
  const rows = await prisma.entity.findMany({ where: { userId, entityType: "person" } });
  return rows.filter(isConfirmedEntity);
}

/**
 * @param {string} userId
 * @param {{ id?: string, name?: string, self?: boolean, kin?: string }} subject
 * @returns {Promise<{ people: Array<{ id: string, name: string, isSelf: boolean }>, label: string }>}
 */
export async function resolveSubjects(userId, subject = {}) {
  const people = await confirmedPeople(userId);
  const pick = (rows) => rows.map((row) => ({ id: row.id, name: row.name, isSelf: Boolean(row.isSelf) })).sort((a, b) => a.name.localeCompare(b.name));
  if (subject.id) return { people: pick(people.filter((row) => row.id === subject.id)), label: "" };
  if (subject.self) return { people: pick(people.filter((row) => row.isSelf)), label: "you" };
  if (subject.kin) {
    const kin = fold(subject.kin);
    if (KINDS.has(kin)) return { people: pick(people.filter((row) => !row.isSelf && fold(row.kind) === kin)), label: kin };
    if (LINKED[kin]) {
      const self = people.find((row) => row.isSelf);
      if (!self) return { people: [], label: kin };
      const links = (await prisma.relationship.findMany({ where: { userId, OR: [{ fromId: self.id }, { toId: self.id }] } }))
        .map(presentLink)
        .filter((link) => link.truthStatus === TRUTH.confirmed);
      const ids = new Set();
      for (const [type, direction] of LINKED[kin]) {
        for (const link of links.filter((l) => l.type === type)) {
          if ((direction === "out" || direction === "either") && link.fromId === self.id) ids.add(link.toId);
          if ((direction === "in" || direction === "either") && link.toId === self.id) ids.add(link.fromId);
        }
      }
      return { people: pick(people.filter((row) => ids.has(row.id) && !row.isSelf)), label: kin };
    }
    return { people: [], label: kin };
  }
  const name = fold(subject.name);
  if (!name) return { people: [], label: "" };
  const named = people.filter((row) => fold(row.name) === name || (row.aliases || []).some((alias) => fold(alias) === name));
  return { people: pick(named), label: String(subject.name).trim() };
}
