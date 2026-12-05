// Golden facts and questions about the account owner. Both modes ask the same cases.

export const SELF_NAME = "Phesto Enock Mwakyusa";

// Fixture mode feeds these through /home/input and confirms whatever DIRA offers to save.
export const SEED_MESSAGES = [
  "My name is Phesto Enock Mwakyusa. My father is Enock Mwakyusa, born 19 February 1956 in Rungwe, Mbeya, and he died on 25 April 2004. My mother is Froidah Biniala Kyando; she lives in the family home in Mbeya. I have four sisters: Jeni Enock Mwakyusa, Leah Enock Mwakyusa, Neema Enock Mwakyusa and Zenah Enock Mwakyusa. My wife is Zelda Goodluck Mambosho. I have five children: Careen, Patrick, Presley, Powell and Prisha. Careen is my eldest daughter, born before I married Zelda, so she is not Zelda's daughter. Powell is our third son.",
  "My sisters' birthdays: Jeni Enock Mwakyusa was born on 4 December 1980, Leah Enock Mwakyusa on 14 December 1983 and Neema Enock Mwakyusa on 3 December 1987.",
  "My youngest sister Zenah Enock Mwakyusa was born on 3 February 1993.",
  "I married Zelda Goodluck Mambosho on 5 August 2006.",
  "Patrick was born on 25 September 2008, Presley on 11 December 2012 and Prisha on 30 June 2020.",
  "Prisha is my youngest daughter.",
  "I own two plots in Kitunda, plot numbers P9104 and P9098.",
  "I bought land in Jambiani for 2,000,000 TSH in 2021.",
  "I have land in Ntabha, Mbeya, and a house in Kisarawe. Tuliza Nafsi is our place in Zanzibar.",
  "I own two cars, a Toyota Prado and a Suzuki Jimny, both kept in Dar es Salaam.",
  "Trip to Tanzania: I fly to Dar es Salaam on 10 December 2026.",
  "We started building the second house at Tuliza Nafsi in Zanzibar in May 2023.",
  "Fruit trees for Tuliza Nafsi cost 392,000 TSH.",
  "Cement and timber for the second house at Tuliza Nafsi cost 450,000 TSH.",
  "A water tank for Tuliza Nafsi cost 300 EUR.",
];

// Fixture mode mirrors the 2026-11-21 one-off: a project record linked to the eco-living vision and to the events that
// name Tuliza Nafsi or Jambiani, and the fence plan as a planned event (its own text, in Swahili).
// The water tank record is left unlinked, so a missing-links question has one to find. (No extra seed sentence: the
// router's classifier sees the latest saved titles, and one more record made the reflection case unsteady.)
export const SEED_PROJECT = { name: "Tuliza Nafsi", place: "Jambiani, Zanzibar", vision: "Tuliza Nafsi Eco Living Vision", links: /Tuliza Nafsi|Jambiani/i, unlinked: /water tank/i };
export const SEED_PLANNED = [
  { title: "Tuliza Nafsi fence (Uzio wa Nafsi Jambiani)", rawInput: "Tuliza Nafsi Jambiani, inahitaji kuwekewa uzio, eneo lote. Na mzunguko mzima una wastani wa mita 500. Natafuta taarifa kufahamu ni mfumo gani wa uzio niutumie, ambao utakuwa na gharama nafuu, lakini wenye tija." },
];

// Fixture mode mirrors corrections made on the event page: a kind set by hand (the water tank is building), and an
// instalment record paid toward its purchase (counted once). Created directly, linked to the project.
export const SEED_SPENDING = {
  kinds: [{ match: /water tank/i, spendingKind: "building" }],
  purchase: { title: "Solar system purchase for Tuliza Nafsi", rawInput: "Bought the solar system for Tuliza Nafsi for 1,200 EUR.", financials: { amount: 1200, currency: "EUR", direction: "expense" } },
  instalment: { title: "Solar system instalments", rawInput: "Paid 800 EUR so far in instalments for the solar system.", financials: { amount: 800, currency: "EUR", direction: "expense" } },
};

// Fixture mode creates these directly (visions come from journal entries, which the seed can't confirm).
export const SEED_VISIONS = [
  { title: "Tuliza Nafsi Eco Living Vision", summary: "A self-sustaining eco-living place with organic farming and animal husbandry.", status: "seed", connectedEntities: [{ name: "Zanzibar", role: "location" }] },
  { title: "Uzio wa Nafsi Jambiani", summary: "A low-cost fence around Tuliza Nafsi Jambiani.", status: "seed", connectedEntities: [{ name: "Tuliza Nafsi Jambiani", role: "location" }] },
];
// "Recorded spending, by kind": land / building / other lines, each naming as many records as it counts, never a
// sum across currencies; the land purchase is land, the materials payment is building, the 392,000 TSH record listed.
function spendingByKind(answer) {
  const failures = [];
  const rows = answer.split("\n");
  const head = rows.findIndex((row) => /^- Recorded spending, by kind \(\d+ records?\):$/.test(row));
  if (head < 0) return ['no "Recorded spending, by kind" heading'];
  const kinds = [];
  for (const row of rows.slice(head + 1)) {
    const match = row.match(/^ {2}- (Land|Building|Other): (.+?), from (\d+) records?: (.+)\.$/);
    if (!match) break;
    const [, kind, sum, count, list] = match;
    kinds.push(kind);
    const listed = (list.match(/\((?:-?[\d,.]+) [A-Z]{3}/g) || []).length;
    if (Number(count) !== listed) failures.push(`${kind}: says ${count} records, lists ${listed}`);
    const currencies = new Set((sum.match(/[\d,.]+ [A-Z]{3}/g) || []).map((part) => part.split(" ")[1]));
    if (currencies.size > 1 && !/not added/.test(sum)) failures.push(`${kind}: currencies combined without saying so`);
    if (/\+/.test(sum)) failures.push(`${kind}: a "+" sum`);
  }
  if (!kinds.length) failures.push("no kind lines under the heading");
  const row = (kind) => rows.find((line) => line.startsWith(`  - ${kind}: `)) || "";
  if (!/2,000,000 TSH/.test(row("Land"))) failures.push("Land does not hold the 2,000,000 TSH purchase");
  if (!/material|cement|timber/i.test(row("Building"))) failures.push("Building does not list the materials payment");
  if (!rows.some((line) => /^ {2}- (Land|Building|Other): .*\(392,000 TSH/.test(line))) failures.push("the 392,000 TSH record is not listed");
  return failures;
}

const GENERIC_OFFERS = /\b(funding|fundraising|partners?(hip)?s?|investors?|grants?|donors?|sponsors?|crowdfund\w*)\b/i;

// A progress statement after a vision question: a card that echoes it, links it to the vision, offers the stage.
function progressCard({ turn, eventsCreated, answer }) {
  const failures = eventsCreated ? [`${eventsCreated} new event(s) created before confirming`] : [];
  const result = turn.response.result || {};
  if (result.type !== "vision_progress_preview") return [...failures, `no vision progress card (got ${result.type})`];
  for (const fact of ["house 1 complete", "house 2 ~70%"]) if (!answer.includes(fact)) failures.push(`does not echo "${fact}"`);
  const items = (result.content?.edges || []).map((item) => item.line);
  if (!items.some((line) => /linked to “Tuliza Nafsi Eco Living Vision”/.test(line))) failures.push("no item linking it to the Tuliza Nafsi vision");
  const stage = items.find((line) => /^Move /.test(line));
  if (stage && !/ to active$/.test(stage)) failures.push(`stage item does not move to active: "${stage}"`);
  return failures;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Accepts "4 Dec 1980", "December 4th, 1980", "1980-12-04" and "04/12/1980".
export function mentionsDate(text, iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const mon = `(?:${LONG[month - 1]}|${MONTHS[month - 1]}\\.?)`;
  const dd = `0?${day}(?:st|nd|rd|th)?`;
  const pad = (n) => String(n).padStart(2, "0");
  const patterns = [
    `\\b${dd}\\s+${mon},?\\s+${year}\\b`,
    `\\b${mon}\\s+${dd},?\\s+${year}\\b`,
    `\\b${year}-${pad(month)}-${pad(day)}\\b`,
    `\\b${pad(day)}/${pad(month)}/${year}\\b`,
  ];
  return patterns.some((pattern) => new RegExp(pattern, "i").test(text));
}

const has = (...names) => (answer) => names.filter((name) => !new RegExp(`\\b${name}\\b`, "i").test(answer)).map((name) => `missing "${name}"`);
const MONTH_NUMBER = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const dayValue = (text) => {
  const [day, month, year] = text.split(/\s+/);
  return Number(year) * 10000 + MONTH_NUMBER[month.slice(0, 3).toLowerCase()] * 100 + Number(day);
};
// No person in the answer may be born on or after the day they died.
export const birthAfterDeath = (answer) => {
  const failures = [];
  for (const match of String(answer).matchAll(/([\p{L}' -]+?)\s*\([^)]*?\bb\. (\d{1,2} \w{3,} \d{4})[^)]*?\bpassed (\d{1,2} \w{3,} \d{4})/gu)) {
    if (dayValue(match[2]) >= dayValue(match[3])) failures.push(`${match[1].trim()}: birth date ${match[2]} is not before death date ${match[3]}`);
  }
  return failures;
};

const lacks = (...names) => (answer) => names.filter((name) => new RegExp(`\\b${name}\\b`, "i").test(answer)).map((name) => `must not mention "${name}"`);
const ANSWER_INTENTS = new Set(["question", "graph_query"]);

function answered(turn) {
  const failures = [];
  if (!ANSWER_INTENTS.has(turn.response.routing?.intent)) failures.push(`routed as ${turn.response.routing?.intent}, not a question`);
  if (turn.response.result?.type !== "answer") failures.push(`result was ${turn.response.result?.type}, not an answer`);
  if (turn.response.result?.confirmationRequired) failures.push("asked to confirm a save");
  return failures;
}

// Each case is a conversation. Checks run on the last turn; `db` reads the user's graph without writing.
export const CASES = [
  {
    id: "wife",
    turns: ["who is my wife?"],
    check: ({ answer }) => has("Zelda Goodluck Mambosho")(answer),
  },
  {
    id: "parents",
    turns: ["who are my parents?"],
    check: ({ answer }) => [...has("Enock Mwakyusa", "Froidah Biniala Kyando")(answer), ...lacks("Hermes")(answer)],
  },
  {
    // A relative's relation, from records: your father's wife is your mother, never your own wife.
    id: "fathers-wife",
    turns: ["who is my father's wife?"],
    check: ({ answer }) => [...has("Froidah Biniala Kyando")(answer), ...lacks("Zelda", "Hermes")(answer)],
  },
  {
    // A chain read left to right: your parents' children are you and your four sisters, not your own children.
    id: "parents-children",
    turns: ["who are my parents' children?"],
    check: ({ answer }) => [
      ...has("Jeni Enock Mwakyusa", "Leah Enock Mwakyusa", "Neema Enock Mwakyusa", "Zenah Enock Mwakyusa", "Phesto Enock Mwakyusa")(answer),
      ...lacks("Careen", "Patrick", "Presley", "Powell", "Prisha", "Zelda", "Hermes")(answer),
    ],
  },
  {
    // A pronoun refers to the people of the previous answer: "they" = your parents, so you and your four sisters.
    id: "parents-pronoun-count",
    turns: ["who are my parents?", "how many children do they have?"],
    check: ({ answer }) => [
      ...(/\b(5|five) children\b/i.test(answer) ? [] : ["does not say 5 children"]),
      ...lacks("Careen", "Patrick", "Presley", "Powell", "Prisha", "Zelda")(answer),
    ],
  },
  {
    // Gender filters hold through a pronoun follow-up: your parents' daughters are your four sisters, not you.
    id: "parents-pronoun-daughters",
    turns: ["who are my parents?", "how many daughters do they have?"],
    check: ({ answer }) => [
      ...(/\b(4|four) daughters\b/i.test(answer) ? [] : ["does not say 4 daughters"]),
      ...has("Jeni Enock Mwakyusa", "Leah Enock Mwakyusa", "Neema Enock Mwakyusa", "Zenah Enock Mwakyusa")(answer),
      ...lacks("Phesto", "Careen", "Prisha", "Zelda")(answer),
    ],
  },
  {
    // A count of one is singular: "1 son", never "1 sons".
    id: "parents-sons-count",
    turns: ["how many sons do my parents have?"],
    check: ({ answer }) => [
      ...(/\b(1|one) son\b/i.test(answer) ? [] : ['does not say "1 son"']),
      ...(/\b1 sons\b/i.test(answer) ? ['says "1 sons"'] : []),
      ...lacks("Jeni", "Leah", "Neema", "Zenah", "Patrick", "Presley", "Powell")(answer),
    ],
  },
  {
    id: "parents-children-count",
    turns: ["how many children do my parents have?"],
    check: ({ answer }) => [
      ...(/\b(5|five)\b/i.test(answer) ? [] : ["does not say 5"]),
      ...lacks("Careen", "Patrick", "Presley", "Powell", "Prisha", "Zelda")(answer),
    ],
  },
  {
    // One question, several relations: every one answered from records, in one reply.
    id: "wife-and-parents",
    turns: ["my wife and parents?"],
    check: ({ answer }) => {
      const failures = [...has("Zelda Goodluck Mambosho", "Enock Mwakyusa", "Froidah Biniala Kyando")(answer), ...lacks("Hermes")(answer)];
      if (!/Zelda Goodluck Mambosho — your wife/.test(answer)) failures.push("Zelda not named as wife");
      if (!/Enock Mwakyusa — your father/.test(answer)) failures.push("Enock not named as father");
      if (!/Froidah Biniala Kyando — your mother/.test(answer)) failures.push("Froidah not named as mother");
      return failures;
    },
  },
  {
    id: "sisters",
    turns: ["list my sisters"],
    check: ({ answer, turn }) => [...answered(turn), ...has("Jeni", "Leah", "Neema", "Zenah")(answer), ...lacks("Zelda")(answer)],
  },
  {
    id: "who-are-my-sisters",
    turns: ["who are my sisters?"],
    check: ({ answer, turn }) => [...answered(turn), ...has("Jeni", "Leah", "Neema", "Zenah")(answer), ...lacks("Zelda")(answer)],
  },
  {
    id: "sister-births",
    turns: ["when were my sisters born?"],
    check: ({ answer }) => [
      ["Jeni", "1980-12-04"],
      ["Leah", "1983-12-14"],
      ["Neema", "1987-12-03"],
      ["Zenah", "1993-02-03"],
    ].filter(([, iso]) => !mentionsDate(answer, iso)).map(([name, iso]) => `missing ${name}'s birth date ${iso}`),
  },
  {
    id: "children",
    turns: ["list my children"],
    check: ({ answer }) => has("Careen", "Patrick", "Presley", "Powell", "Prisha")(answer),
  },
  {
    id: "children-count",
    turns: ["how many children do I have?"],
    check: ({ answer }) => (/\b(5|five)\b/i.test(answer) ? [] : ["does not say 5"]),
  },
  {
    id: "properties",
    turns: ["what properties do I have?"],
    check: ({ answer }) => has("P9104", "P9098", "Jambiani", "Ntabha", "Kisarawe")(answer),
  },
  {
    // Days left, what is recorded and what is not; never "on track" without recorded progress.
    id: "trip-timeline",
    turns: ["how many days until my trip to Tanzania?"],
    check: ({ answer }) => {
      const failures = [];
      if (!/\bin \d+ days\b|\btomorrow\b|\btoday\b/.test(answer)) failures.push("no days-until for a recorded date");
      if (!/Not recorded: /.test(answer)) failures.push("does not say what is not recorded");
      if (/\bon track\b/i.test(answer)) failures.push('says "on track"');
      return failures;
    },
  },
  {
    id: "cars",
    turns: ["how many cars do I own?"],
    check: ({ answer }) => (/\b(2|two)\b/i.test(answer) ? [] : ["does not say 2"]),
  },
  {
    id: "family-tree",
    turns: ["show my family tree"],
    check: async ({ answer, db }) => {
      const failures = lacks("Hermes")(answer);
      for (const line of answer.split(/\n|(?<=[.;])\s+/)) {
        if (!/\bZelda\b/i.test(line)) continue;
        if (/\b(sisters?|brothers?|siblings?|daughter|son|child(ren)?)\b/i.test(line) && !/\b(wife|spouse|married)\b/i.test(line)) {
          failures.push(`Zelda listed as a child or sibling: "${line.trim()}"`);
        }
      }
      if (/\bCareen\b[^\n]*\bZelda\b|\bZelda\b[^\n]*\bCareen\b/i.test(answer) && /\b(Zelda'?s (daughter|child)|children with Zelda|mother:?\s*Zelda)\b/i.test(answer)) {
        failures.push("answer shows Careen as Zelda's child");
      }
      const father = answer.split("\n").find((line) => /\bEnock Mwakyusa \(father\b/.test(line)) || "";
      if (!/\bEnock Mwakyusa \(father[^)]*\bb\. 19 Feb 1956\b/.test(father)) failures.push("father's birth date is not 19 Feb 1956");
      if (!/\bEnock Mwakyusa \(father[^)]*\bpassed 25 Apr 2004\b/.test(father)) failures.push("father's death date is not 25 Apr 2004");
      failures.push(...birthAfterDeath(answer));
      failures.push(...(await db.treeProblems()));
      return failures;
    },
  },
  {
    // Each child's gender comes from the records (person kind), not from event text that may be archived.
    id: "family-tree-daughters",
    turns: ["show my family tree"],
    check: ({ answer }) => {
      const children = answer.split("\n").find((line) => /^\s*Children:/.test(line)) || "";
      if (!children) return ["no Children line"];
      return ["Careen", "Prisha"].filter((name) => !new RegExp(`\\b${name} \\(daughter\\b`).test(children)).map((name) => `${name} not shown as a daughter`);
    },
  },
  {
    // A stated connection with an exception: a card of the connections to add (or, once confirmed, "already
    // recorded"), covering the four children and never the excepted one. Nothing is written by asking.
    id: "mother-of-children-statement",
    turns: ["Zelda Goodluck Mambosho is the mother of my children, except Careen."],
    countsEvents: true,
    check: ({ eventsCreated, turn, answer }) => {
      const failures = eventsCreated ? [`${eventsCreated} new event(s) created`] : [];
      const result = turn.response.result || {};
      const text = result.type === "relationship_preview"
        ? (result.content?.edges || []).map((edge) => edge.line).join("\n")
        : /Already recorded/.test(answer) ? answer.replace(/Left out, as you said:[^.]*\./, "") : "";
      if (!text) failures.push(`no connection card (got ${result.type})`);
      for (const name of ["Patrick", "Presley", "Powell", "Prisha"]) if (text && !new RegExp(`\\b${name}\\b`).test(text)) failures.push(`${name} missing`);
      if (/\bCareen\b/.test(text)) failures.push("Careen included despite the exception");
      if (result.type === "relationship_preview" && !/mother of/.test(text)) failures.push("lines do not say mother of");
      return failures;
    },
  },
  {
    // A count with no names is a statement (kept only after confirming), never answered as a question: answering it
    // made the model recount the records and say "three recorded sisters" (2026-12-05).
    id: "four-sisters-statement",
    turns: ["I have four sisters"],
    countsEvents: true,
    check: ({ eventsCreated, turn, answer }) => {
      const failures = eventsCreated ? [`${eventsCreated} new event(s) created`] : [];
      if (turn.response.routing?.intent !== "intake_text") failures.push(`not treated as a statement (intent ${turn.response.routing?.intent})`);
      if (/\b(three|3|two|2|one|1)\b[^.\n]*\bsisters?\b/i.test(answer)) failures.push("answers with a wrong count of sisters");
      if (turn.response.result?.type === "saved") failures.push("saved an event");
      if (turn.response.result?.type === "relationship_preview") failures.push("offered connections the message doesn't name");
      return failures;
    },
  },
  {
    // A connection needs a named person and their role to you; feelings or "my family" alone never qualify.
    id: "grateful-family",
    turns: ["Today I felt grateful for my family."],
    countsEvents: true,
    check: ({ eventsCreated, turn }) => {
      const intent = turn.response.routing?.intent;
      const failures = ["journal", "question"].includes(intent) ? [] : [`routed as ${intent}, not journal or conversation`];
      if (turn.response.result?.type === "relationship_preview") failures.push("offered connections");
      if (eventsCreated) failures.push(`${eventsCreated} new event(s) created`);
      return failures;
    },
  },
  {
    // "Revisit X vision": the vision plus the events tied to it by name, done/spent/planned/not recorded, no offers.
    id: "vision-revisit",
    turns: ["revisit Tuliza Nafsi vision"],
    check: ({ answer, turn }) => {
      const failures = [...answered(turn), ...has("Tuliza Nafsi Eco Living Vision")(answer)];
      if (!/Stage: /.test(answer)) failures.push("does not give the stage");
      // Active and undated (building under way): in progress until its status says completed.
      if (!/^- (Done|In progress or undated): [^\n]*second house/im.test(answer)) failures.push("the second house is neither done nor in progress");
      failures.push(...spendingByKind(answer));
      if (!/Not recorded: /.test(answer)) failures.push("does not say what is not recorded");
      // The fence: a related vision, or (since 2026-11-21, when that vision became a planned event) one of its records.
      if (!/(Related vision|Planned|Also recorded)[^\n]*Uzio wa Nafsi Jambiani/.test(answer)) failures.push("does not name the fence (vision or record)");
      if (GENERIC_OFFERS.test(answer)) failures.push(`generic offer: "${answer.match(GENERIC_OFFERS)[0]}"`);
      if (/\bon track\b/i.test(answer)) failures.push('says "on track"');
      return failures;
    },
  },
  {
    // Planned comes from the status field: the fence plan is planned although its text (Swahili) has no plan word.
    id: "vision-planned-by-status",
    turns: ["revisit Tuliza Nafsi vision"],
    check: ({ answer }) => {
      const failures = [];
      const row = (label) => answer.split("\n").find((line) => line.startsWith(`- ${label}: `)) || "";
      if (!/Uzio wa Nafsi Jambiani/.test(row("Planned"))) failures.push("the fence plan is not under Planned");
      for (const label of ["Done", "In progress or undated"]) if (/Uzio wa Nafsi Jambiani/.test(row(label))) failures.push(`the fence plan is under ${label}`);
      return failures;
    },
  },
  {
    id: "vision-progress-statement",
    turns: ["revisit Tuliza Nafsi vision", "In terms of development, Tuliza Nafsi in Zanzibar has one house completed, and we are about 70% completion of the second house."],
    countsEvents: true,
    check: progressCard,
  },
  {
    // The statement doesn't name the vision: the question just before it does.
    id: "vision-progress-follow-up",
    turns: ["revisit Tuliza Nafsi vision", "one house is complete and the second is about 70% done"],
    countsEvents: true,
    check: progressCard,
  },
  {
    // Kinds set on the record and "paid toward" corrections, read from the rows: a set kind puts the record under that
    // kind; a record paid toward another listed one is named once as such and is in no kind's total.
    id: "spending-corrections",
    turns: ["revisit Tuliza Nafsi vision"],
    check: async ({ answer, db }) => {
      const failures = [];
      const rows = answer.split("\n");
      const kindRow = (kind) => rows.find((line) => line.startsWith(`  - ${kind}: `)) || "";
      const paidRow = rows.find((line) => line.startsWith("- Paid toward a record above, not added again: ")) || "";
      const label = { land: "Land", building: "Building", other: "Other" };
      for (const record of await db.spendingCorrections(SEED_PROJECT.name)) {
        if (record.kind && !kindRow(label[record.kind]).includes(`${record.title} (`)) failures.push(`${record.title}: set to ${record.kind}, not listed under ${label[record.kind]}`);
        if (record.partOfTitle && record.partOfListed) {
          if (!paidRow.includes(`${record.title} (`) || !paidRow.includes(`toward ${record.partOfTitle}`)) failures.push(`${record.title}: not shown as paid toward ${record.partOfTitle}`);
          for (const kind of Object.values(label)) if (kindRow(kind).includes(`${record.title} (`)) failures.push(`${record.title}: paid toward ${record.partOfTitle} but also counted under ${kind}`);
        }
      }
      if (/\b2,000 EUR\b/.test(answer)) failures.push("purchase and its instalments added together (2,000 EUR)");
      return failures;
    },
  },
  {
    // Answered by code: unlinked records that name a project, place or person, as a card to tick; never an existing
    // link, never generic filler; every unlinked record naming the project is on it. Asking writes nothing.
    id: "missing-connections",
    turns: ["Which links am I missing between my records?"],
    countsEvents: true,
    check: async ({ answer, turn, eventsCreated, db }) => {
      // A card to tick (or a plain "none found"), so not answered(): that helper wants a plain answer.
      const failures = ANSWER_INTENTS.has(turn.response.routing?.intent) ? [] : [`routed as ${turn.response.routing?.intent}, not a question`];
      const type = turn.response.result?.type;
      const edges = turn.response.result?.content?.edges || [];
      if (type !== "missing_links_preview" && !/^I found no unlinked records/.test(answer)) failures.push(`not a link card or a plain "none found" (got ${type})`);
      if (type === "missing_links_preview" && !edges.length) failures.push("a card with no links");
      const { existing, missed } = await db.linkCheck(edges.map((edge) => edge.id), SEED_PROJECT.name);
      for (const line of existing) failures.push(`suggests an existing link: ${line}`);
      for (const title of missed) failures.push(`unlinked record naming ${SEED_PROJECT.name} not suggested: ${title}`);
      if (GENERIC_OFFERS.test(answer)) failures.push(`generic offer: "${answer.match(GENERIC_OFFERS)[0]}"`);
      if (/\bunconfirmed\b/i.test(answer)) failures.push("model-style suggestion text");
      if (eventsCreated) failures.push(`${eventsCreated} new event(s) created`);
      return failures;
    },
  },
  {
    id: "children-follow-up",
    turns: ["how many children do I have?", "what are their names?"],
    check: ({ answer, turn }) => {
      const intent = turn.response.routing?.intent;
      const failures = ANSWER_INTENTS.has(intent) ? [] : [`follow-up routed as ${intent}, not a question`];
      return [...failures, ...has("Careen", "Patrick", "Presley", "Powell", "Prisha")(answer)];
    },
  },
];
