// Integrity checks on the directory's data (src/data.js).
// Run with `pnpm test`. These catch mistakes the page would render silently.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

// data.js is a classic browser script that declares `const INV`.
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(`${read("src/data.js")}\n;globalThis.INV = INV;`, sandbox, {
  filename: "src/data.js",
});
const INV = sandbox.INV;

const TYPES = new Set([
  "paper",
  "model",
  "dataset",
  "antibody",
  "reagent",
  "reference",
  "service",
  "tool",
  "gap",
]);
const USE_STATUS = new Set([
  "verified",
  "listed",
  "abstract",
  "partial",
  "unchecked",
]);

// Arrays built from sandbox data belong to another realm, so compare lengths
// rather than deep-equal against a local [].
const problems = (label, list) =>
  assert.equal(list.length, 0, `${label}:\n  ${list.join("\n  ")}`);

test("every entry has a unique id", () => {
  const seen = new Set();
  problems(
    "duplicate ids",
    INV.all.map((r) => r.id).filter((id) => seen.has(id) || !seen.add(id)),
  );
});

test("every entry has a known type", () => {
  problems(
    "unknown types",
    INV.all.filter((r) => !TYPES.has(r.type)).map((r) => `${r.id}: ${r.type}`),
  );
});

test("every entry has at least one research area, all known", () => {
  const areas = new Set(INV.AREAS.map((a) => a.id));
  problems(
    "bad areas",
    INV.all
      .filter(
        (r) =>
          !Array.isArray(r.areas) ||
          r.areas.length === 0 ||
          r.areas.some((a) => !areas.has(a)),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.areas)}`),
  );
});

test("every entry sits in a known At a glance column", () => {
  const cols = new Set(INV.COLS.map((c) => c.id));
  problems(
    "unknown columns",
    INV.all.filter((r) => !cols.has(r.col)).map((r) => `${r.id}: ${r.col}`),
  );
});

test("the catalog supplies a reference list even for entries without publications", () => {
  problems(
    "entries without a reference list",
    INV.all.filter((r) => !Array.isArray(r.refs)).map((r) => r.id),
  );
});

test("all records have species metadata for the directory-wide Species filter", () => {
  problems(
    "invalid species",
    INV.all
      .filter(
        (r) =>
          !Array.isArray(r.species) ||
          !r.species.length ||
          r.species.some((name) => typeof name !== "string" || !name.trim()),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.species)}`),
  );
});

test("the Contact Registry survives retirement of the duplicate episignature reference", () => {
  const typeOf = (id) => INV.all.find((r) => r.id === id)?.type;
  assert.equal(typeOf("r-registry"), "reference");
  assert.equal(typeOf("d-episig"), "dataset");
  assert.equal(typeOf("r-episig"), undefined);
});

test("every citation in refs resolves to a publication", () => {
  problems(
    "unresolved refs",
    INV.all.flatMap((r) =>
      r.refs.filter((p) => !INV.byPmid[p]).map((p) => `${r.id}: ${p}`),
    ),
  );
});

test("every use has a known evidence status", () => {
  problems(
    "bad use status",
    INV.all.flatMap((r) =>
      (r.uses || [])
        .filter((u) => !USE_STATUS.has(u.status))
        .map((u) => `${r.id}: ${u.status}`),
    ),
  );
});

// A confirm flag uses the stock sentence or supplies its own.
test("confirm flags are true or a sentence", () => {
  problems(
    "bad confirm",
    INV.all
      .filter((r) => "confirm" in r)
      .filter(
        (r) =>
          r.confirm !== true &&
          !(typeof r.confirm === "string" && r.confirm.trim().endsWith(".")),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.confirm)}`),
  );
});

test("entry links use https", () => {
  problems(
    "non-https links",
    INV.all
      .filter((r) => r.url && !r.url.startsWith("https://"))
      .map((r) => `${r.id}: ${r.url}`),
  );
});

// Update both timestamps whenever entry data changes.
test("asOf matches the JSON-LD dateModified", () => {
  const asOf = new Date(INV.asOf);
  assert.ok(!Number.isNaN(asOf.getTime()), `asOf is not a date: ${INV.asOf}`);
  const m = read("index.html").match(/"dateModified":\s*"([^"]+)"/);
  assert.ok(m, "index.html has no JSON-LD dateModified");
  assert.equal(
    new Date(m[1]).toISOString(),
    asOf.toISOString(),
    "Update INV.asOf in src/data.js and dateModified in index.html together",
  );
});
