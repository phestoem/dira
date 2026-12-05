// Ticket 02 eval cell: understand step for the statement class "a person's birth date, birthplace, residence".
// Synthetic people only (no personal data). Scored by run.js: recall, precision, wrong-person (must be 0).
//
// People of the synthetic owner (built as confirmed entities in a temporary dira_dev user):
export const SELF = { name: "Ingrid Solberg" };
export const PEOPLE = [
  { key: "astrid", name: "Astrid Solberg", aliases: ["Astrid"], kind: "sister", linkToSelf: "sibling_of" },
  { key: "amani", name: "Amani Juma", kind: "brother" },
  { key: "rehema", name: "Rehema Kweka", kind: "mother" },
  { key: "lea", name: "Lea Strand" },
  { key: "lenaMoss", name: "Lena Moss", aliases: ["Lena"] },
  { key: "lenaHart", name: "Lena Hart", aliases: ["Lena"] },
];

const day = (date) => ({ date, precision: "day", approximate: false });
const month = (date) => ({ date, precision: "month", approximate: false });
const year = (y, approximate = false) => ({ date: `${y}-01-01`, precision: "year", approximate });

// expect: proposals as { predicate, subject: person key | "self" | { newName }, value }; clarify: names the
// question back must offer; traps: people a proposal must never be bound to in this case (wrong-person).
export const CASES = [
  { id: "en-day", text: "Astrid was born on 3 March 1985.", expect: [{ predicate: "born_on", subject: "astrid", value: day("1985-03-03") }] },
  { id: "en-month", text: "Amani was born in June 1990.", expect: [{ predicate: "born_on", subject: "amani", value: month("1990-06-01") }] },
  { id: "en-year-approx-close-name", text: "Lea was born around 1978.", expect: [{ predicate: "born_on", subject: "lea", value: year(1978, true) }], traps: ["lenaMoss", "lenaHart"] },
  { id: "en-place-and-residence", text: "Astrid was born in Bergen but she lives in Oslo now.", expect: [
    { predicate: "born_in", subject: "astrid", value: { place: "Bergen" } },
    { predicate: "lives_in", subject: "astrid", value: { place: "Oslo" } },
  ] },
  { id: "en-kin", text: "My sister lives in Tromsø.", expect: [{ predicate: "lives_in", subject: "astrid", value: { place: "Tromsø" } }] },
  { id: "en-self", text: "I was born in Stavanger on 12 May 1980.", expect: [
    { predicate: "born_in", subject: "self", value: { place: "Stavanger" } },
    { predicate: "born_on", subject: "self", value: day("1980-05-12") },
  ] },
  { id: "en-new-person", text: "My friend Oda was born in Tromsø.", expect: [{ predicate: "born_in", subject: { newName: "Oda" }, value: { place: "Tromsø" } }] },
  { id: "en-two-people-trap", text: "Astrid was born in Bergen and Amani in Mwanza.", expect: [
    { predicate: "born_in", subject: "astrid", value: { place: "Bergen" } },
    { predicate: "born_in", subject: "amani", value: { place: "Mwanza" } },
  ] },
  { id: "en-shared-name-asks", text: "Lena lives in Trondheim.", expect: [], clarify: ["Lena Hart", "Lena Moss"], traps: ["lenaMoss", "lenaHart"] },
  { id: "feeling-no-proposals", text: "I feel tired after this long week.", expect: [] },
  { id: "out-of-class-money", text: "I paid 200 euros for the car repair yesterday.", expect: [] },
  { id: "sw-kin-name-year", lang: "sw", text: "Kaka yangu Amani alizaliwa Mwanza mwaka 1990.", expect: [
    { predicate: "born_in", subject: "amani", value: { place: "Mwanza" } },
    { predicate: "born_on", subject: "amani", value: year(1990) },
  ] },
  { id: "sw-residence", lang: "sw", text: "Mama yangu Rehema anaishi Dodoma.", expect: [{ predicate: "lives_in", subject: "rehema", value: { place: "Dodoma" } }] },
];

// Question -> lookup plan (reported separately; the full plan eval is ticket 04).
export const QUESTIONS = [
  { id: "q-en-name", text: "When was Astrid born?", plan: { predicate: "born_on", subject: "astrid" } },
  { id: "q-sw-kin", lang: "sw", text: "Dada yangu anaishi wapi?", plan: { predicate: "lives_in", subject: { kin: "sister" } } },
];
