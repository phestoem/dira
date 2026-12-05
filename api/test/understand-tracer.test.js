// Ticket 02, the first tracer end to end (exact): typed statement -> understand (stubbed model server) -> one card
// -> confirm -> question -> templated answer with its source cited. Through /home/input and /home/confirm.
// With DIRA_UNDERSTAND_V2 off none of it runs.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import Fastify from "fastify";

const UNDERSTAND = /You read one message from the owner of a personal life record/;

async function harness(t, flag) {
  const model = { understandCalls: 0, replies: [] };
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const system = String(JSON.parse(body || "{}").messages?.[0]?.content || "");
      if (UNDERSTAND.test(system)) {
        model.understandCalls++;
        const reply = model.replies.shift();
        if (reply) {
          res.writeHead(200, { "content-type": "application/json" });
          return res.end(JSON.stringify({ id: "stub", object: "chat.completion", created: 0, model: "stub", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(reply) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }));
        }
      }
      res.writeHead(503, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: { message: "stub: unavailable" } }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const env = { OPENAI_BASE_URL: `${base}/v1`, GROQ_BASE_URL: `${base}/groq/v1`, OPENAI_API_KEY: "sk-test-stub", GROQ_API_KEY: "gsk-test-stub", DIRA_BRIDGE: "off", DIRA_FACT_CHIPS: "off", DIRA_AUTO_EXTRACT: "off", DIRA_UNDERSTAND_V2: flag };
  const saved = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]));
  Object.assign(process.env, env);
  t.after(() => {
    for (const [name, value] of Object.entries(saved)) value === undefined ? delete process.env[name] : (process.env[name] = value);
    server.close();
  });
  const { prisma } = await import("../src/prisma.js");
  const homeRoutes = (await import("../src/routes/home.js")).default;
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const user = await prisma.user.create({ data: { email: `tracer-${stamp}@example.com`, handle: `tracer${stamp}`, name: "Ingrid Solberg" } });
  t.after(async () => {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
  });
  await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Ingrid Solberg", isSelf: true } });
  const astrid = await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Solberg", aliases: ["Astrid"], kind: "sister" } });
  const app = Fastify();
  app.decorate("authenticate", async (request) => {
    request.userId = user.id;
  });
  await app.register(homeRoutes);
  t.after(() => app.close());
  const input = (message, headers = {}) => app.inject({ method: "POST", url: "/home/input", headers, payload: { message } }).then((r) => ({ status: r.statusCode, body: r.json() }));
  const confirm = (sessionId, extra = {}) => app.inject({ method: "POST", url: "/home/confirm", payload: { sessionId, confirmed: true, ...extra } }).then((r) => ({ status: r.statusCode, body: r.json() }));
  return { prisma, user, astrid, model, input, confirm };
}

test.after(async () => {
  const { prisma } = await import("../src/prisma.js");
  await prisma.$disconnect();
});

const todayInHelsinki = () => {
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

const STATEMENT = "Astrid was born on 3 March 1985 in Bergen.";
const statementReply = {
  kind: "statement",
  facts: [
    { predicate: "born_on", subject: { ref: "p1" }, date: { year: 1985, month: 3, day: 3 }, evidence: "Astrid was born on 3 March 1985" },
    { predicate: "born_in", subject: { ref: "p1" }, place: "Bergen", evidence: "Astrid was born on 3 March 1985 in Bergen" },
  ],
};

test("tracer: statement -> one card -> confirm one item -> the question is answered from it, citing the message", async (t) => {
  const { prisma, user, astrid, model, input, confirm } = await harness(t, "on");
  model.replies.push(statementReply);
  const card = await input(STATEMENT);
  assert.equal(card.status, 200);
  assert.equal(card.body.action, "confirm");
  assert.equal(card.body.result.type, "proposal_card");
  assert.equal(card.body.result.confirmationRequired, true);
  assert.equal(card.body.result.confirmationText, "Save these 2 facts from your message?");
  assert.deepEqual(card.body.result.content.edges.map((e) => e.line), ["Astrid Solberg: born on 3 March 1985", "Astrid Solberg: born in Bergen"]);
  const [source] = await prisma.source.findMany({ where: { userId: user.id } });
  assert.equal(source.rawContent, STATEMENT);
  assert.equal(await prisma.fact.count({ where: { userId: user.id, truthStatus: "proposed" } }), 2);

  const bornOn = card.body.result.content.edges[0].id;
  const saved = await confirm(card.body.sessionId, { selectedEdgeIds: [bornOn] });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.result.type, "proposal_saved");
  assert.equal(saved.body.result.confirmationText, "Saved 1 fact. Left out 1.");
  const facts = await prisma.fact.findMany({ where: { userId: user.id }, orderBy: { predicate: "asc" } });
  assert.deepEqual(facts.map((f) => [f.predicate, f.truthStatus, f.subjectId, f.sourceIds]), [
    ["born_in", "rejected", astrid.id, [source.id]],
    ["born_on", "confirmed", astrid.id, [source.id]],
  ]);

  model.replies.push({ kind: "question", question: { predicate: "born_on", subject: { ref: "p1" } } });
  const answer = await input("When was Astrid born?");
  assert.equal(answer.body.result.type, "answer");
  assert.equal(answer.body.routing.intent, "question");
  assert.equal(answer.body.result.content.reply, `Astrid Solberg was born on 3 March 1985. Source: your message of ${todayInHelsinki()}.`);
  assert.equal(answer.body.result.content.path, "operations");
  assert.deepEqual(answer.body.result.content.citations.map((c) => c.id), [source.id]);
  assert.equal(model.understandCalls, 2);
});

test("tracer: dismissing the card rejects every item and keeps the source", async (t) => {
  const { prisma, user, model, input, confirm } = await harness(t, "on");
  model.replies.push(statementReply);
  const card = await input(STATEMENT);
  const done = await confirm(card.body.sessionId, { confirmed: false });
  assert.equal(done.body.result.content.message, "Left it as it was.");
  assert.deepEqual((await prisma.fact.findMany({ where: { userId: user.id } })).map((f) => f.truthStatus), ["rejected", "rejected"]);
  assert.equal(await prisma.source.count({ where: { userId: user.id } }), 1);
});

test("tracer: a readonly request shows the card, writes nothing and cannot confirm", async (t) => {
  const { prisma, user, model, input, confirm } = await harness(t, "on");
  model.replies.push(statementReply);
  const card = await input(STATEMENT, { "x-dira-readonly": "1" });
  assert.equal(card.body.result.type, "proposal_card");
  assert.equal(card.body.result.content.edges.length, 2);
  assert.equal(await prisma.source.count({ where: { userId: user.id } }), 0);
  assert.equal(await prisma.fact.count({ where: { userId: user.id } }), 0);
  assert.equal((await confirm(card.body.sessionId)).status, 409);
});

test("tracer: an already recorded statement needs no card; a shared name asks", async (t) => {
  const { prisma, user, astrid, model, input } = await harness(t, "on");
  await prisma.entity.update({ where: { id: astrid.id }, data: { birthDate: new Date("1985-03-03T00:00:00.000Z") } });
  model.replies.push({ kind: "statement", facts: [statementReply.facts[0]] });
  const already = await input("Astrid was born on 3 March 1985.");
  assert.equal(already.body.result.type, "answer");
  assert.equal(already.body.result.content.reply, "Already recorded: Astrid Solberg, born on 3 March 1985.");
  await prisma.entity.create({ data: { userId: user.id, entityType: "person", name: "Astrid Berg", aliases: ["Astrid"] } });
  model.replies.push({ kind: "statement", facts: [{ predicate: "born_in", subject: { ref: "p1" }, place: "Bergen", evidence: "Astrid was born in Bergen" }] });
  const ask = await input("Astrid was born in Bergen.");
  assert.equal(ask.body.result.content.reply, "Which Astrid do you mean: Astrid Berg or Astrid Solberg?");
  assert.equal(await prisma.fact.count({ where: { userId: user.id } }), 0);
});

test("tracer: with DIRA_UNDERSTAND_V2 off the understand step is never called and no source is written", async (t) => {
  const { prisma, user, model, input } = await harness(t, "off");
  model.replies.push(statementReply);
  await input(STATEMENT);
  await input("When was Astrid born?");
  assert.equal(model.understandCalls, 0);
  assert.equal(await prisma.source.count({ where: { userId: user.id } }), 0);
  assert.equal(await prisma.fact.count({ where: { userId: user.id } }), 0);
});

test("glue: the old path takes over when understand is unavailable, finds nothing, or the answer falls through", async (t) => {
  const { user } = await harness(t, "on");
  const { v2Input } = await import("../src/services/understand/homeV2.js");
  const reply = (output) => ({ model: async () => JSON.stringify(output) });
  assert.equal(await v2Input(user.id, "Astrid was born in Bergen.", { model: async () => { throw new Error("down"); } }), null);
  assert.equal(await v2Input(user.id, "What a long week.", reply({ kind: "other" })), null);
  assert.equal(await v2Input(user.id, "Astrid owns a boat.", reply({ kind: "statement", facts: [{ predicate: "owns", subject: { ref: "p1" }, place: "a boat", evidence: "Astrid owns a boat" }] })), null);
  assert.equal(await v2Input(user.id, "When was Astrid born?", reply({ kind: "question", question: { predicate: "born_on", subject: { ref: "p1" } } })), null);
  assert.equal(await v2Input(user.id, "How much did the plot cost?", reply({ kind: "question", question: { predicate: "paid", subject: { self: true } } })), null);
});
