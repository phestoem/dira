// Contamination scan: personal data lives in the database only. No name, place, identifier or golden sentence from
// the owner's records may appear in tracked files outside the exempt paths.
// Words come from two sources, read at run time and never written anywhere:
//   1. the golden cases and personal.js (api/scripts/golden, which hold the owner's real records by design);
//   2. dira_dev: names and aliases of confirmed people, places and projects (and each part of a person's name).
// Used by api/test/contamination.test.js and by the git pre-commit hook (.githooks/pre-commit):
//   node api/scripts/contamination/scan.js --staged   scan the staged versions of staged files (the hook)
//   node api/scripts/contamination/scan.js --all      scan every tracked file in the working tree (the test)
// Exit 0 clean, 1 hits (listed), 2 the scan could not run (the hook blocks on 1 and 2).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASES, SEED_MESSAGES, SELF_NAME } from "../golden/cases.js";
import { PERSONAL } from "../golden/personal.js";

const API_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const REPO_DIR = join(API_DIR, "..");

// Paths that may hold the owner's records: the golden cases themselves.
const EXEMPT = [/^api\/scripts\/golden\//];
const TEXT_FILE = /\.(js|mjs|cjs|ts|tsx|jsx|json|md|sql|prisma|sh|py|yml|yaml|txt|html|css|env\.example)$|(^|\/)(Dockerfile|CLAUDE\.md|README)$/;
const SKIP = /(^|\/)(node_modules|\.next|dist|out)\/|(^|\/)package-lock\.json$/;
// Capitalised words in the cases that are ordinary words, months, brands or units.
const ORDINARY = new Set(["my", "i", "i'm", "she", "he", "her", "his", "our", "we", "is", "in", "after", "the", "and", "tsh", "eur", "toyota", "suzuki", "prado", "jimny", "dar", "es", "salaam", "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "who", "what", "when", "how", "list", "show", "tell", "do", "does", "which", "where", "home", "me", "self",
  // Generic words and phrases that are also names of confirmed records (Swahili pronouns, "family home").
  "mimi", "wewe", "yeye", "sisi", "wao", "family home"]);

const goldenTexts = () => [...SEED_MESSAGES, ...CASES.flatMap((item) => item.turns)];

export function staticWords() {
  const words = new Set([...PERSONAL, ...SELF_NAME.split(" ")]);
  for (const text of goldenTexts()) {
    for (const match of text.matchAll(/(?<![\p{L}\d])[\p{Lu}][\p{L}\d]+(?:-[\p{L}\d]+)*/gu)) {
      // A capital at the start of a sentence is grammar, not a name.
      const before = text.slice(0, match.index).trimEnd();
      if (!before || /[.!?:]$/.test(before)) continue;
      words.add(match[0]);
    }
  }
  return words;
}

export function goldenSentences() {
  return [...new Set(goldenTexts().flatMap((text) => [text, ...text.split(/(?<=[.!?])\s+/)]).map((text) => text.trim().replace(/\s+/g, " ").toLowerCase()).filter((text) => text.length >= 24))];
}

/** Names of confirmed people, places and projects in dira_dev (refuses any other database). */
export async function databaseWords() {
  const { config } = await import("dotenv");
  config({ path: join(API_DIR, ".env"), quiet: true });
  const db = (() => { try { return new URL(process.env.DATABASE_URL).pathname.slice(1); } catch { return ""; } })();
  if (db !== "dira_dev") throw new Error(`the scan reads dira_dev only; DATABASE_URL names ${db || "no database"}`);
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient({ log: [] });
  const { isConfirmedEntity } = await import("../../src/services/domain/shape.js");
  try {
    const rows = (await prisma.entity.findMany({ where: { entityType: { in: ["person", "place", "project"] } }, select: { entityType: true, name: true, aliases: true, attributes: true, mergedIntoId: true, status: true } }))
      .filter(isConfirmedEntity);
    const words = new Set();
    for (const row of rows) {
      for (const name of [row.name, ...(row.aliases || [])]) {
        if (!name) continue;
        words.add(name.trim());
        if (row.entityType === "person") for (const part of name.trim().split(/\s+/)) words.add(part);
      }
    }
    return words;
  } finally {
    await prisma.$disconnect();
  }
}

// The owner's first name may appear in Markdown (the working rules and tickets name the reviewer), never in code.
const OWNER_FIRST = SELF_NAME.split(" ")[0].toLowerCase();
const patternOf = (list) => (!list.length ? /(?!)/ : new RegExp(`(?<![\\p{L}\\d])(${list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\d])`, "iu"));

export function matcher(words) {
  const list = [...new Set([...words].map((w) => w.trim()))].filter((w) => w.length >= 3 && !ORDINARY.has(w.toLowerCase()));
  list.sort((a, b) => b.length - a.length);
  const codePattern = patternOf(list);
  const docPattern = patternOf(list.filter((w) => w.toLowerCase() !== OWNER_FIRST));
  const golden = goldenSentences();
  return (path, text) => {
    const pattern = path.endsWith(".md") ? docPattern : codePattern;
    const hits = [];
    const flat = text.replace(/\s+/g, " ").toLowerCase();
    for (const sentence of golden) if (flat.includes(sentence)) hits.push(`${path}: golden sentence "${sentence.slice(0, 50)}"`);
    text.split("\n").forEach((line, index) => {
      const match = line.match(pattern);
      if (match) hits.push(`${path}:${index + 1}: "${match[1]}"`);
    });
    return hits;
  };
}

export const inScope = (path) => TEXT_FILE.test(path) && !SKIP.test(path) && !EXEMPT.some((re) => re.test(path));

const git = (args) => execFileSync("git", args, { cwd: REPO_DIR, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const paths = (out) => out.split("\0").filter(Boolean);

/** [{ path, text }] for the staged versions of staged files, or for every tracked file (working tree). */
export function filesToScan(mode) {
  if (mode === "staged") {
    return paths(git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])).filter(inScope)
      .map((path) => ({ path, text: git(["show", `:${path}`]) }));
  }
  // Every tracked file as it is in the working tree (the test runs this before anything is staged).
  return paths(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"])).filter(inScope).filter((path) => existsSync(join(REPO_DIR, path)))
    .map((path) => ({ path, text: readFileSync(join(REPO_DIR, path), "utf8") }));
}

export async function scan(files, { database = true } = {}) {
  const words = staticWords();
  if (database) for (const w of await databaseWords()) words.add(w);
  const check = matcher(words);
  return files.flatMap(({ path, text }) => check(path, text));
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const mode = process.argv.includes("--all") ? "all" : "staged";
  try {
    const hits = await scan(filesToScan(mode));
    if (hits.length) {
      console.error(`contamination scan: personal data in ${mode === "staged" ? "staged files" : "tracked files"}; commit blocked:\n${hits.join("\n")}`);
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    console.error(`contamination scan could not run, commit blocked: ${err.message}`);
    process.exit(2);
  }
}
