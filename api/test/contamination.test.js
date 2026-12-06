import assert from "node:assert/strict";
import test from "node:test";
import { SELF_NAME } from "../scripts/golden/cases.js";
import { databaseWords, filesToScan, inScope, matcher, scan } from "../scripts/contamination/scan.js";

// Personal data lives in the database only. The scan (api/scripts/contamination/scan.js, also the git pre-commit
// hook) takes its words from the golden cases, personal.js and, at run time, the names of confirmed people, places
// and projects in dira_dev. Every tracked or new file outside api/scripts/golden must be clean.

test("the matcher flags a name from the word list, whole words only, and a golden sentence", () => {
  const check = matcher(new Set(["Kari Nordby", "Kari", "Nordby", "Solvik"]));
  assert.deepEqual(check("a.js", "// Kari lives in Solvik\nconst karibu = 1;"), ['a.js:1: "Kari"']);
  assert.deepEqual(check("a.js", "nothing here"), []);
  assert.deepEqual(check("a.js", "x\nKari Nordby"), ['a.js:2: "Kari Nordby"']);
});

test("ordinary words and very short names are not hits", () => {
  const check = matcher(new Set(["Home", "mimi", "Al", "family home"]));
  assert.deepEqual(check("a.js", "mimi naishi; Al went home; the family home"), []);
});

test("the owner's first name is allowed in Markdown only", () => {
  const first = SELF_NAME.split(" ")[0];
  const check = matcher(new Set(SELF_NAME.split(" ")));
  assert.deepEqual(check("CLAUDE.md", `${first} merges after review`), []);
  assert.equal(check("a.js", `// ${first} merges after review`).length, 1);
});

test("scope: golden folder exempt, dependencies and build output skipped, text files in", () => {
  assert.equal(inScope("api/scripts/golden/cases.js"), false);
  assert.equal(inScope("web/node_modules/x/index.js"), false);
  assert.equal(inScope("api/package-lock.json"), false);
  for (const path of ["api/src/a.js", "docs/PROGRESS.md", "CLAUDE.md", "web/app/page.tsx", "api/prisma/schema.prisma", "ops/backup/x.sh"]) assert.equal(inScope(path), true, path);
});

test("the word list includes confirmed names read from dira_dev", async () => {
  const words = await databaseWords();
  assert.ok(words.size > 0, "no confirmed names read from dira_dev");
});

test("every tracked or new file outside api/scripts/golden is free of personal data", async () => {
  const hits = await scan(filesToScan("all"));
  assert.deepEqual(hits, [], `personal data in the repository:\n${hits.join("\n")}`);
});
