// Checks on particular records in this directory's data. scripts/check-data.test.ts holds
// the integrity checks that apply to any directory's data.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createCatalog } from "../src/catalog.ts";
import { createDirectoryData } from "./data/index.ts";

const catalog = createCatalog(createDirectoryData());

test("the Contact Registry survives retirement of the duplicate episignature reference", () => {
  const typeOf = (id: string) => catalog.all.find((r) => r.id === id)?.type;
  assert.equal(typeOf("r-registry"), "reference");
  assert.equal(typeOf("d-episig"), "dataset");
  assert.equal(typeOf("r-episig"), undefined);
});
