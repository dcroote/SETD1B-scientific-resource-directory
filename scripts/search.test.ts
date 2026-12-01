import assert from "node:assert/strict";
import { test } from "node:test";
import { createQuery } from "../src/search.ts";

test("highlighting matches the visible text of names containing punctuation", () => {
  const query = createQuery("r&d (v2)");
  const name = "R&D (v2) & partners";
  assert.ok(query.matches(name.toLowerCase()));
  assert.equal(
    query.highlight(name),
    "<mark>R&amp;D</mark> <mark>(v2)</mark> &amp; partners",
  );
  assert.equal(createQuery("amp").highlight("R&D"), "R&amp;D");
});

test("one-letter search terms filter results and keep their original display", () => {
  const query = createQuery("  X   lab ");
  assert.ok(query.matches("lab x"));
  assert.equal(query.matches("lab y"), false);
  assert.equal(query.matchesName("X"), false);
  assert.equal(query.highlight("Lab X"), "<mark>Lab</mark> X");
});
