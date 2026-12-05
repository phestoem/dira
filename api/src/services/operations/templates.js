// Answer wording (ticket 02): code templates filled only from operation results and citations. No model.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// A stored date at its own precision: never adds a day or month that was not stated.
export function dateWords({ date, precision, approximate } = {}) {
  const [year, month, day] = String(date || "").split("-").map(Number);
  let words;
  if (precision === "year") words = `${year}`;
  else if (precision === "month") words = `${MONTHS[month - 1]} ${year}`;
  else words = `${day} ${MONTHS[month - 1]} ${year}`;
  return { words, approximate: approximate === true, precision };
}

function dayInZone(iso, timeZone) {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

const CHANNEL = { manual: "your message", conversation: "your conversation", manual_edit: "your edit", email: "an email", upload: "a file you uploaded" };

export function citationWords(citation, timeZone) {
  if (citation.kind === "entity") return `${citation.name}'s person page`;
  return `${CHANNEL[citation.channel] || "a source"} of ${dayInZone(citation.receivedAt, timeZone)}`;
}

export function citationLine(citations, timeZone) {
  if (!citations.length) return "";
  const parts = citations.map((c) => citationWords(c, timeZone));
  return `${parts.length === 1 ? "Source" : "Sources"}: ${parts.join("; ")}.`;
}

// The value as a predicate phrase without its subject: "born on 3 March 1985", "born in Bergen".
export function valuePhrase(predicate, value, { self = false } = {}) {
  if (predicate === "born_on" || predicate === "died_on") {
    const { words, approximate, precision } = dateWords(value);
    const verb = predicate === "born_on" ? "born" : "died";
    const prep = approximate ? "around" : precision === "day" ? "on" : "in";
    return `${verb} ${prep} ${words}`;
  }
  if (predicate === "born_in") return `born in ${value.place}`;
  if (predicate === "lives_in") return `${self ? "live" : "lives"} in ${value.place}`;
  return `${predicate} ${JSON.stringify(value)}`;
}

const NOUN = { born_on: "birth date", died_on: "date of death", born_in: "birthplace", lives_in: "place of residence" };

export function statement(subject, predicate, value) {
  const phrase = valuePhrase(predicate, value, { self: subject.isSelf });
  const copula = predicate === "lives_in" ? "" : subject.isSelf ? "were " : "was ";
  return `${subject.isSelf ? "You" : subject.name} ${copula}${phrase}.`;
}

const possessive = (subject) => (subject.isSelf ? "your" : `${subject.name}'s`);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function notRecorded(subject, predicate) {
  return `${capital(possessive(subject))} ${NOUN[predicate] || predicate} is not recorded.`;
}

export function unconfirmedLine(predicate, pending, timeZone) {
  if (!pending.length) return "";
  const items = pending.map(({ value, citations }) => {
    const cited = citations.map((c) => citationWords(c, timeZone)).join("; ");
    return `${valuePhrase(predicate, value)} (${cited ? `${cited}, ` : ""}not confirmed yet)`;
  });
  return `Unconfirmed: ${items.join("; ")}.`;
}

export function conflictLine(subject, predicate, groups, timeZone) {
  const items = groups.map(({ value, citations }) => {
    const words = predicate === "born_on" || predicate === "died_on" ? (value.approximate ? "around " : "") + dateWords(value).words : value.place;
    return `${words} (${citations.map((c) => citationWords(c, timeZone)).join("; ")})`;
  });
  const list = items.length === 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
  const count = items.length === 2 ? "Two" : `${items.length}`;
  return `${count} confirmed values for ${possessive(subject)} ${NOUN[predicate] || predicate} disagree: ${list}. Tell me which is right.`;
}

// label is the name or kin word as asked ("Astrid", "sister").
export function clarifyLine(label, people) {
  const names = people.map((p) => p.name);
  const list = names.length === 2 ? names.join(" or ") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
  return `Which ${label} do you mean: ${list}?`;
}
