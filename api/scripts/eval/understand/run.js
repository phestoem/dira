// Ticket 02 eval cell for the understand step (real model calls, synthetic data, dira_dev only).
//   npm run eval:understand [-- --runs 3]
// Builds a temporary synthetic user (confirmed people + one confirmed sibling link), runs every case through
// understand() (model + guards) --runs times, and scores: recall, precision, wrong-person (must be 0); question cases
// are scored separately (right subject + right predicate). Pass: mean recall >= 0.85 and wrong-person 0 in every run.
// Writes logs/eval-understand-<stamp>.json (full model replies) and prints the report. The user is deleted after.
import "dotenv/config";
import { writeFileSync } from "fs";
import { prisma } from "../../../src/prisma.js";
import { buildContext, understand } from "../../../src/services/understand/understand.js";
import { createUnderstandModel, OPENAI_MODEL } from "../../../src/services/understand/model.js";
import { valueKey } from "../../../src/services/confirm/proposals.js";
import { CASES, PEOPLE, QUESTIONS, SELF } from "./cases.js";

// USD per million tokens (OpenAI list prices; not checked against the official page on 2026-12-06).
// Pick the model with DIRA_UNDERSTAND_MODEL (config only; same prompt and call).
const PRICES = {
  "gpt-4o-mini": { input: 0.15, cachedInput: 0.075, output: 0.6 },
  "gpt-4.1": { input: 2, cachedInput: 0.5, output: 8 },
};
const PRICE = PRICES[OPENAI_MODEL];
if (!PRICE) { console.error(`no price for ${OPENAI_MODEL}; add it to PRICES`); process.exit(2); }
const RECALL_FLOOR = 0.85;

const args = process.argv.slice(2);
const runs = Number(args[args.indexOf("--runs") + 1]) > 0 && args.includes("--runs") ? Number(args[args.indexOf("--runs") + 1]) : 3;
const dbName = (() => { try { return new URL(process.env.DATABASE_URL).pathname.slice(1); } catch { return ""; } })();
if (dbName !== "dira_dev") { console.error(`refusing to run: database is ${dbName || "unknown"}, not dira_dev`); process.exit(2); }

const fold = (s) => String(s || "").trim().toLocaleLowerCase();
const pct = (x) => (x === null ? "n/a" : `${(100 * x).toFixed(1)}%`);

async function setup() {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const user = await prisma.user.create({ data: { email: `eval-understand-${stamp}@example.com`, handle: `evalund${stamp}`, name: SELF.name } });
  const self = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: SELF.name, isSelf: true } });
  const ids = { self: self.id };
  for (const p of PEOPLE) {
    const row = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: p.name, aliases: p.aliases || [], kind: p.kind || null } });
    ids[p.key] = row.id;
    if (p.linkToSelf) await prisma.relationship.create({ data: { userId: user.id, fromKind: "entity", fromId: self.id, toKind: "entity", toId: row.id, type: p.linkToSelf, category: "family", status: "confirmed", source: "eval" } });
  }
  return { user, ids };
}

function scoreStatement(testCase, out, ids, nameOf) {
  const subjectMatches = (expected, got) => {
    if (typeof expected === "object") return fold(got.newPerson?.name) === fold(expected.newName);
    return got.entityId === ids[expected];
  };
  const sameValue = (e, p) => e.predicate === p.predicate && valueKey(e.predicate, e.value) === valueKey(p.predicate, p.value);
  const used = new Set();
  let matched = 0;
  const missing = [];
  for (const e of testCase.expect) {
    const i = out.proposals.findIndex((p, k) => !used.has(k) && sameValue(e, p) && subjectMatches(e.subject, p.subject));
    if (i >= 0) { used.add(i); matched++; } else missing.push(e);
  }
  const extra = out.proposals.filter((_, k) => !used.has(k));
  const traps = new Set((testCase.traps || []).map((key) => ids[key]));
  const wrongPerson = out.proposals.filter((p) =>
    (p.subject.entityId && traps.has(p.subject.entityId))
    || testCase.expect.some((e) => sameValue(e, p) && !subjectMatches(e.subject, p.subject)));
  let clarifyOk = null;
  if (testCase.clarify) {
    const want = [...testCase.clarify].sort().join("|");
    clarifyOk = out.clarify.some((c) => c.options.map((o) => o.name).sort().join("|") === want);
  }
  const expectedItems = testCase.expect.length + (testCase.clarify ? 1 : 0);
  const matchedItems = matched + (clarifyOk ? 1 : 0);
  const show = (p) => ({ predicate: p.predicate, subject: p.subject.entityId ? nameOf(p.subject.entityId) : { newName: p.subject.newPerson.name }, value: p.value, evidence: p.evidenceText });
  return {
    expectedItems, matchedItems, returned: out.proposals.length, correct: matched, wrongPerson: wrongPerson.length,
    failed: matchedItems < expectedItems || extra.length > 0 || wrongPerson.length > 0,
    detail: {
      missing: missing.map((e) => ({ ...e, subject: typeof e.subject === "object" ? e.subject : e.subject === "self" ? SELF.name : nameOf(ids[e.subject]) })),
      extra: extra.map(show), wrongPerson: wrongPerson.map(show), clarifyExpected: testCase.clarify || null, clarifyOk,
      returned: { kind: out.kind, unavailable: out.unavailable, proposals: out.proposals.map(show), clarify: out.clarify.map((c) => c.text), dropped: out.dropped },
    },
  };
}

function scoreQuestion(testCase, out, ids) {
  const want = testCase.plan;
  const plan = out.plan;
  const ok = Boolean(plan) && plan.predicate === want.predicate
    && (typeof want.subject === "object" ? plan.subject.kin === want.subject.kin : plan.subject.id === ids[want.subject]);
  return { ok, detail: { expected: want, returned: { kind: out.kind, plan, clarify: out.clarify.map((c) => c.text), dropped: out.dropped } } };
}

async function main() {
  const { user, ids } = await setup();
  const names = Object.fromEntries([[ids.self, SELF.name], ...PEOPLE.map((p) => [ids[p.key], p.name])]);
  const nameOf = (id) => names[id] || id;
  const report = { at: new Date().toISOString(), model: OPENAI_MODEL, runs: [], price: PRICE };
  try {
    const context = await buildContext(user.id);
    for (let run = 1; run <= runs; run++) {
      const calls = [];
      const model = createUnderstandModel({ onCall: (c) => calls.push(c) });
      const r = { run, expected: 0, matched: 0, returned: 0, correct: 0, wrongPerson: 0, failures: [], questions: [], usage: { input: 0, cachedInput: 0, output: 0 }, providers: {} };
      for (const testCase of CASES) {
        const before = calls.length;
        const out = await understand(testCase.text, context, { model });
        const raw = calls.slice(before).map((c) => c.raw ?? `(failed: ${c.error})`);
        const s = scoreStatement(testCase, out, ids, nameOf);
        r.expected += s.expectedItems; r.matched += s.matchedItems; r.returned += s.returned; r.correct += s.correct; r.wrongPerson += s.wrongPerson;
        if (s.failed) r.failures.push({ id: testCase.id, lang: testCase.lang || "en", text: testCase.text, expected: { proposals: testCase.expect, clarify: testCase.clarify || null }, ...s.detail, modelRaw: raw });
        r.cases = [...(r.cases || []), { id: testCase.id, ok: !s.failed, returned: s.returned, wrongPerson: s.wrongPerson }];
      }
      for (const q of QUESTIONS) {
        const before = calls.length;
        const out = await understand(q.text, context, { model });
        const s = scoreQuestion(q, out, ids);
        r.questions.push({ id: q.id, lang: q.lang || "en", text: q.text, ok: s.ok, ...(s.ok ? {} : { ...s.detail, modelRaw: calls.slice(before).map((c) => c.raw ?? `(failed: ${c.error})`) }) });
      }
      for (const c of calls) {
        r.providers[c.provider] = (r.providers[c.provider] || 0) + 1;
        if (c.usage) for (const k of Object.keys(r.usage)) r.usage[k] += c.usage[k];
      }
      r.calls = calls.length;
      r.recall = r.expected ? r.matched / r.expected : null;
      r.precision = r.returned ? r.correct / r.returned : null;
      r.costUsd = ((r.usage.input - r.usage.cachedInput) * PRICE.input + r.usage.cachedInput * PRICE.cachedInput + r.usage.output * PRICE.output) / 1e6;
      report.runs.push(r);
    }
  } finally {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    await prisma.$disconnect();
  }
  const mean = (k) => report.runs.reduce((a, r) => a + (r[k] ?? 0), 0) / report.runs.length;
  report.mean = { recall: mean("recall"), precision: mean("precision"), wrongPerson: report.runs.reduce((a, r) => a + r.wrongPerson, 0) };
  report.total = { calls: report.runs.reduce((a, r) => a + r.calls, 0), input: report.runs.reduce((a, r) => a + r.usage.input, 0), cachedInput: report.runs.reduce((a, r) => a + r.usage.cachedInput, 0), output: report.runs.reduce((a, r) => a + r.usage.output, 0), costUsd: report.runs.reduce((a, r) => a + r.costUsd, 0) };
  report.total.perMessageUsd = report.total.costUsd / report.total.calls;
  report.pass = report.mean.recall >= RECALL_FLOOR && report.runs.every((r) => r.wrongPerson === 0);
  const file = `../logs/eval-understand-${report.at.replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(report, null, 1));

  console.log(`eval:understand  model ${report.model}  cases ${CASES.length} statements + ${QUESTIONS.length} questions  runs ${runs}`);
  for (const r of report.runs) {
    console.log(`run ${r.run}: recall ${pct(r.recall)} (${r.matched}/${r.expected})  precision ${pct(r.precision)} (${r.correct}/${r.returned})  wrong-person ${r.wrongPerson}  questions ${r.questions.filter((q) => q.ok).length}/${r.questions.length}  calls ${r.calls} ${JSON.stringify(r.providers)}  tokens in ${r.usage.input} (cached ${r.usage.cachedInput}) out ${r.usage.output}  $${r.costUsd.toFixed(5)}`);
    console.log(`       cases: ${r.cases.map((c) => `${c.id}:${c.ok ? "ok" : "FAIL"}`).join("  ")}`);
  }
  console.log(`mean: recall ${pct(report.mean.recall)}  precision ${pct(report.mean.precision)}  wrong-person total ${report.mean.wrongPerson}  -> ${report.pass ? "PASS" : "FAIL"} (recall >= ${pct(RECALL_FLOOR)}, wrong-person 0)`);
  console.log(`total: ${report.total.calls} calls, tokens in ${report.total.input} (cached ${report.total.cachedInput}) out ${report.total.output}, $${report.total.costUsd.toFixed(5)}`);
  console.log(`cost per message: $${(report.total.costUsd / report.total.calls).toFixed(6)} (${Math.round(report.total.input / report.total.calls)} in / ${Math.round(report.total.output / report.total.calls)} out tokens)`);
  for (const r of report.runs) for (const f of r.failures) console.log(`\nFAILED run ${r.run} ${f.id} [${f.lang}] ${JSON.stringify(f.text)}\n${JSON.stringify(f, null, 1)}`);
  for (const r of report.runs) for (const q of r.questions.filter((x) => !x.ok)) console.log(`\nFAILED run ${r.run} ${q.id} [${q.lang}] ${JSON.stringify(q.text)}\n${JSON.stringify(q, null, 1)}`);
  console.log(`\nfull report: ${file}`);
  process.exit(report.pass ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect().catch(() => {});
  process.exit(2);
});
