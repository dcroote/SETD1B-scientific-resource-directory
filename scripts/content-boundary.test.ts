// Everything about a directory's gene belongs in its content folder. The engine (index.html,
// src/ and scripts/) must not name a gene, so any content folder can reuse it.
// directory.test.ts checks that each gene-specific field the engine renders shows the
// configured gene; pnpm test:example runs it with the made-up symbol in examples/content/.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { site } from "#content/config.ts";
// The published directory's settings, whichever content folder this run uses.
import { site as published } from "../content/config.ts";
import { buildPage } from "./build.ts";

const root = fileURLToPath(new URL("../", import.meta.url));

// The engine's own source: the page template and the TypeScript and CSS in src/ and scripts/.
const sourceFolders = ["src", "scripts"];
const sourceExtensions = new Set([".ts", ".css"]);

function* filesIn(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (entry.isFile() && sourceExtensions.has(extname(entry.name)))
      yield relative(root, path).split(sep).join("/");
  }
}
// This file is skipped: its matcher test uses sample symbols on purpose.
const engineFiles = [
  "index.html",
  ...sourceFolders.flatMap((folder) => [...filesIn(join(root, folder))]),
].filter((name) => name !== "scripts/content-boundary.test.ts");

// The symbol as a whole word in any letter case (GENE1, Gene1, gene1-theme), but not
// as part of a longer word: a gene named CAT must not match "catalog" or "Publication".
function mentionOf(symbol: string) {
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i");
}

function mentions(pattern: RegExp, files: string[]) {
  return files.flatMap((name) =>
    readFileSync(join(root, name), "utf8")
      .split("\n")
      .flatMap((line, i) =>
        pattern.test(line) ? [`${name}:${i + 1}: ${line.trim()}`] : [],
      ),
  );
}

test("the gene matcher finds whole symbols, not parts of words", () => {
  const cat = mentionOf("CAT");
  for (const word of ["catalog", "catch", "Publication", "concat", "CAT1"])
    assert.equal(cat.test(word), false, word);
  for (const text of ["CAT", "Cat knockout", "anti-CAT", "cat-theme"])
    assert.equal(cat.test(text), true, text);
});

test(`the engine's source files never name the gene (${site.gene})`, () => {
  assert.ok(engineFiles.includes("src/app.ts"), "the scan found the engine");
  assert.deepEqual(
    mentions(mentionOf(site.gene), engineFiles),
    [],
    `Move these mentions of ${site.gene} into the content folder`,
  );
});

test(
  "a page built from other content never names the published directory's gene",
  {
    skip:
      site.gene === published.gene && "this run builds the published directory",
  },
  async () => {
    const page = await buildPage();
    assert.ok(mentionOf(site.gene).test(page), "the page names its own gene");
    const leaks = page
      .split("\n")
      .filter((line) => mentionOf(published.gene).test(line))
      .map((line) => line.trim().slice(0, 200));
    assert.deepEqual(leaks, [], `The page names ${published.gene}`);
  },
);
