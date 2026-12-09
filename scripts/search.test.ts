import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { createQuery, searchText } from "../src/search.ts";
import { fixtureAntibody } from "./fixtures.ts";

test("highlighting matches the visible text of names containing punctuation", () => {
  const query = createQuery("r&d (v2)");
  const name = "R&D (v2) & partners";
  assert.ok(query.matches(name.toLowerCase()));
  assert.equal(
    String(query.highlight(name)),
    "<mark>R&amp;D</mark> <mark>(v2)</mark> &amp; partners",
  );
  assert.equal(String(createQuery("amp").highlight("R&D")), "R&amp;D");
});

test("one-letter search terms filter results and keep their original display", () => {
  const query = createQuery("  X   lab ");
  assert.ok(query.matches("lab x"));
  assert.equal(query.matches("lab y"), false);
  assert.equal(query.matchesName("X"), false);
  assert.equal(String(query.highlight("Lab X")), "<mark>Lab</mark> X");
});

test("an antibody is found by its RRID, with or without the prefix", () => {
  const data = structuredClone(content.data);
  data.antibodies.push({
    ...fixtureAntibody("a-fixture-rrid"),
    rrid: "AB_0000000",
  });
  const catalog = createCatalog({ ...content, data });
  const antibody = catalog.antibodies.find((a) => a.id === "a-fixture-rrid");
  assert.ok(antibody);
  const indexed = searchText(antibody, catalog);
  for (const input of ["AB_0000000", "RRID:AB_0000000", "rrid:ab_0000000"])
    assert.ok(createQuery(input).matches(indexed), input);
});
