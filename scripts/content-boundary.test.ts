// Everything about this directory's gene belongs in content/. The rest of the repository is
// the directory itself, so it must not name the gene. This test fails on any mention outside
// content/, listing each file and line.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { site } from "../content/config.ts";

const root = fileURLToPath(new URL("../", import.meta.url));

// Folders that hold content, dependencies or generated files.
const skippedDirs = new Set([
  "content",
  "node_modules",
  "dist",
  ".git",
  ".wrangler",
]);
// Files that name this deployment rather than the directory's code.
const allowedFiles = new Set([
  "README.md",
  "package.json",
  "wrangler.jsonc",
  "pnpm-lock.yaml",
]);

function* repositoryFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skippedDirs.has(entry.name)) yield* repositoryFiles(path);
    } else if (entry.isFile()) {
      const name = relative(root, path).split(sep).join("/");
      if (!allowedFiles.has(name)) yield name;
    }
  }
}

test(`the gene symbol (${site.gene}) appears only in content/`, () => {
  const gene = new RegExp(
    site.gene.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "i",
  );
  const mentions: string[] = [];
  for (const name of repositoryFiles(root)) {
    const lines = readFileSync(join(root, name), "utf8").split("\n");
    lines.forEach((line, i) => {
      if (gene.test(line)) mentions.push(`${name}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(
    mentions,
    [],
    `Move these mentions of ${site.gene} into content/ (config, taxonomy or data):\n  ${mentions.join("\n  ")}`,
  );
});
