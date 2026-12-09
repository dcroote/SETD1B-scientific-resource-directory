// Integrity checks that apply to any directory's data. They run on content/data/ and, in
// pnpm test:example, on examples/content/data/. Checks about particular records belong in
// content/data.test.ts.
// Run with `pnpm test`. These catch mistakes the page would render silently.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { USE_STATUS } from "../src/evidence.ts";
import { isExperimentalModel } from "../src/presentation.ts";
import type { Publication, Resource } from "../src/types.ts";
import { fixturePaper } from "./fixtures.ts";

// Each type's id prefix, so an id says what kind of record it opens.
const ID_PREFIX: Record<Resource["type"], string> = {
  paper: "p",
  "cell-line": "c-",
  organism: "o-",
  dataset: "d-",
  antibody: "a-",
  reagent: "rg-",
  tool: "t-",
  patient: "pt-",
  gap: "g-",
};
const TYPES = new Set(Object.keys(ID_PREFIX));

const problems = (label: string, list: string[]) =>
  assert.equal(list.length, 0, `${label}:\n  ${list.join("\n  ")}`);

const catalog = createCatalog(content);
// A copy of the directory's data for a test to change, and the catalog made from it.
const editableData = () => structuredClone(content.data);
const catalogOf = (data: typeof content.data) =>
  createCatalog({ ...content, data });

test("every entry has a unique id", () => {
  const seen = new Set<string>();
  problems(
    "duplicate ids",
    catalog.all.map((r) => r.id).filter((id) => seen.has(id) || !seen.add(id)),
  );
});

test("every entry id uses only ASCII letters, digits, and hyphens", () => {
  problems(
    "ids with unsafe characters",
    catalog.all.filter((r) => !/^[A-Za-z0-9-]+$/.test(r.id)).map((r) => r.id),
  );
});

test("every id starts with its type's prefix", () => {
  problems(
    "ids without their type's prefix",
    catalog.all
      .filter((r) => TYPES.has(r.type) && !r.id.startsWith(ID_PREFIX[r.type]))
      .map((r) => `${r.id}: ${r.type}`),
  );
});

test("every entry has a known type", () => {
  problems(
    "unknown types",
    catalog.all
      .filter((r) => !TYPES.has(r.type))
      .map((r) => `${r.id}: ${r.type}`),
  );
});

test("every entry has at least one research area, all known", () => {
  const areas = new Set(catalog.taxonomy.areas.map((a) => a.id));
  problems(
    "bad areas",
    catalog.all
      .filter(
        (r) =>
          !Array.isArray(r.areas) ||
          r.areas.length === 0 ||
          r.areas.some((a) => !areas.has(a)),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.areas)}`),
  );
});

test("the catalog supplies a reference list even for entries without publications", () => {
  problems(
    "entries without a reference list",
    catalog.all.filter((r) => !Array.isArray(r.refs)).map((r) => r.id),
  );
});

test("all records have species metadata for the directory-wide Species filter", () => {
  problems(
    "invalid species",
    catalog.all
      .filter(
        (r) =>
          !Array.isArray(r.species) ||
          !r.species.length ||
          r.species.some((name) => typeof name !== "string" || !name.trim()),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.species)}`),
  );
});

test("every citation in refs resolves to a publication", () => {
  for (const entry of catalog.all) {
    for (const id of entry.refs) {
      assert.doesNotThrow(
        () => catalog.citation(id),
        `${entry.id} cites ${id}`,
      );
    }
  }
});

test("each paper resolves by every PMID and DOI it supplies", () => {
  for (const paper of catalog.papers) {
    if (paper.pmid !== null) assert.equal(catalog.citation(paper.pmid), paper);
    if (paper.doi) assert.equal(catalog.citation(paper.doi), paper);
  }
});

test("every use has a known evidence status", () => {
  problems(
    "bad use status",
    catalog.all.flatMap((r) =>
      ("uses" in r ? r.uses : [])
        .filter((u) => !Object.hasOwn(USE_STATUS, u.status))
        .map((u) => `${r.id}: ${u.status}`),
    ),
  );
});

// A confirm flag uses the stock sentence or supplies its own.
test("confirm flags are true or a sentence", () => {
  for (const r of catalog.all) {
    if ("confirm" in r) {
      assert.ok(
        r.confirm === true ||
          (typeof r.confirm === "string" && r.confirm.trim().endsWith(".")),
        r.id,
      );
    }
  }
});

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

test("entry, use, citation, and site links use valid HTTPS URLs", () => {
  const urls: [label: string, url: string][] = [
    ["site.organization.url", content.site.organization.url],
    ["site.pubmedUrl", content.site.pubmedUrl],
    ...catalog.all.flatMap((r): [string, string][] => [
      ...(r.url !== undefined ? [[r.id, r.url] as [string, string]] : []),
      ...("uses" in r && r.uses
        ? r.uses.flatMap((u, i): [string, string][] =>
            u.url !== undefined ? [[`${r.id}.uses[${i}]`, u.url]] : [],
          )
        : []),
    ]),
    ...content.data.citationStubs.map((stub, i): [string, string] => [
      `citationStubs[${i}]`,
      stub.url,
    ]),
  ];
  problems(
    "non-https links",
    urls
      .filter(([, url]) => !isHttpsUrl(url))
      .map(([label, url]) => `${label}: ${url}`),
  );
});

// Two vendors can sell one antibody under one RRID, so an RRID may repeat; a vendor's catalog
// number may not, since each row is one orderable product.
test("antibody RRIDs are Antibody Registry IDs, and each product is listed once", () => {
  const products = catalog.antibodies.map((a) => `${a.brand} ${a.name}`);
  problems("antibody listings", [
    ...catalog.antibodies
      .filter((a) => a.rrid && !/^AB_\d+$/.test(a.rrid))
      .map((a) => `${a.id}: RRID ${a.rrid} is not like AB_1850180`),
    ...products
      .filter((product, i) => products.indexOf(product) !== i)
      .map((product) => `${product} is listed twice`),
  ]);
});

// Each antibody is a separate product, so a link shared by two of them is a vendor's overview
// page rather than either product's own page.
test("antibodies link to their own pages", () => {
  const idsByUrl = new Map<string, string[]>();
  for (const { url, id } of catalog.antibodies)
    idsByUrl.set(url, [...(idsByUrl.get(url) ?? []), id]);
  problems(
    "antibodies sharing a link",
    [...idsByUrl]
      .filter(([, ids]) => ids.length > 1)
      .map(([url, ids]) => `${url}: ${ids.join(", ")}`),
  );
});

test("supporting links have labels and HTTPS destinations", () => {
  for (const entry of catalog.all) {
    if (!("links" in entry)) continue;
    for (const { label, url } of entry.links ?? []) {
      assert.ok(label.trim(), entry.id);
      assert.equal(new URL(url).protocol, "https:", entry.id);
    }
  }
});

// Only the `name` of a cell line or organism is HTML. The page escapes every other field, so a tag there would
// show as literal text.
test("markup appears only in HTML fields", () => {
  const tag = /<\/?[a-z][^<>]*>/i;
  const found: string[] = [];
  function check(value: unknown, path: string) {
    if (typeof value === "string" && tag.test(value))
      found.push(`${path}: ${value}`);
    else if (value && typeof value === "object")
      for (const [key, v] of Object.entries(value)) check(v, `${path}.${key}`);
  }
  for (const r of catalog.all)
    check(isExperimentalModel(r) ? { ...r, name: "" } : r, r.id);
  problems("markup in plain-text fields", found);
});

test("asOf is a date", () => {
  assert.ok(
    !Number.isNaN(new Date(catalog.asOf).getTime()),
    `asOf is not a date: ${catalog.asOf}`,
  );
});
test("a reference-only publication resolves by both its PMID and DOI", () => {
  const data = editableData();
  const stub = {
    pmid: 99000001,
    doi: "10.5555/test-reference",
    au: "Test A",
    authors: ["Test A"],
    year: 2026,
    jr: "Test journal",
    url: "https://example.org/reference",
  } satisfies Publication;
  data.citationStubs.push(stub);
  const catalog = catalogOf(data);
  assert.equal(catalog.citation(stub.pmid), stub);
  assert.equal(catalog.citation(stub.doi), stub);
});

test("an extra identifier supplied by a reference-only entry resolves to the full paper", () => {
  const data = editableData();
  const paper = fixturePaper("p-fixture-paper", 99000501);
  data.papers.push(paper);
  const doi = "10.5555/test-alternate-identifier";
  data.citationStubs.push({
    pmid: paper.pmid,
    doi,
    au: "Test A",
    authors: [],
    year: 2026,
    jr: "Test journal",
    url: "https://example.org/abstract",
  });
  const catalog = catalogOf(data);
  assert.equal(catalog.citation(doi), catalog.citation(paper.pmid));
});

test("two full papers cannot claim the same publication identifier", () => {
  const data = editableData();
  const paper = fixturePaper("p-fixture-paper", 99000502);
  data.papers.push(paper, { ...paper, id: "p-conflicting-fixture" });
  assert.throws(() => catalogOf(data), {
    message: "Conflicting publication identifier: " + paper.pmid,
  });
});
