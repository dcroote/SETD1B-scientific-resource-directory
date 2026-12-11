// Integrity checks that apply to any directory's data. They run on content/data/ and, in
// pnpm test:example, on examples/content/data/.
// Run with `pnpm check:data` (or `pnpm test`). These catch mistakes the page would render silently.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import {
  HTML_TAG_RE,
  isExperimentalModel,
  publicationUrl,
} from "../src/presentation.ts";
import type { Resource } from "../src/types.ts";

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

const problems = (label: string, list: string[]) =>
  assert.equal(list.length, 0, `${label}:\n  ${list.join("\n  ")}`);

const catalog = createCatalog(content);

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
      .filter((r) => !r.id.startsWith(ID_PREFIX[r.type]))
      .map((r) => `${r.id}: ${r.type}`),
  );
});

test("every entry has at least one research area", () => {
  problems(
    "entries with no research area",
    catalog.all.filter((r) => r.areas.length === 0).map((r) => r.id),
  );
});

test("all records have species metadata for the directory-wide Species filter", () => {
  problems(
    "invalid species",
    catalog.all
      .filter(
        (r) => r.species.length === 0 || r.species.some((name) => !name.trim()),
      )
      .map((r) => `${r.id}: ${JSON.stringify(r.species)}`),
  );
});

test("confirm notes end with a period", () => {
  for (const r of catalog.all) {
    if ("confirm" in r && r.confirm !== undefined) {
      assert.ok(r.confirm.trim().endsWith("."), r.id);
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

test("entry, supporting, use, citation, and site links use valid HTTPS URLs", () => {
  const urls: [label: string, url: string][] = [
    ["site.organization.url", content.site.organization.url],
    ["site.pubmedUrl", content.site.pubmedUrl],
  ];
  for (const r of catalog.all) {
    if (r.url !== undefined) urls.push([r.id, r.url]);
    if ("links" in r && r.links) {
      for (const [i, link] of r.links.entries())
        urls.push([`${r.id}.links[${i}]`, link.url]);
    }
    if ("uses" in r && r.uses) {
      for (const [i, use] of r.uses.entries()) {
        if (use.url !== undefined) urls.push([`${r.id}.uses[${i}]`, use.url]);
      }
    }
  }
  for (const [i, stub] of content.data.citationStubs.entries())
    urls.push([`citationStubs[${i}]`, stub.url ?? publicationUrl(stub)]);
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
  const antibodies = catalog.all.filter((r) => r.type === "antibody");
  const seenProducts = new Set<string>();
  const duplicates: string[] = [];
  for (const a of antibodies) {
    const product = `${a.brand} ${a.name}`;
    if (seenProducts.has(product))
      duplicates.push(`${product} is listed twice`);
    seenProducts.add(product);
  }
  problems("antibody listings", [
    ...antibodies
      .filter((a) => a.rrid && !/^AB_\d+$/.test(a.rrid))
      .map((a) => `${a.id}: RRID ${a.rrid} is not like AB_1850180`),
    ...duplicates,
  ]);
});

// Each antibody is a separate product, so a link shared by two of them is a vendor's overview
// page rather than either product's own page.
test("antibodies link to their own pages", () => {
  const idsByUrl = new Map<string, string[]>();
  for (const { url, id } of catalog.all.filter((r) => r.type === "antibody"))
    idsByUrl.set(url, [...(idsByUrl.get(url) ?? []), id]);
  problems(
    "antibodies sharing a link",
    [...idsByUrl]
      .filter(([, ids]) => ids.length > 1)
      .map(([url, ids]) => `${url}: ${ids.join(", ")}`),
  );
});

test("supporting links have labels", () => {
  for (const entry of catalog.all) {
    if (!("links" in entry)) continue;
    for (const { label } of entry.links ?? []) {
      assert.ok(label.trim(), entry.id);
    }
  }
});

// Only the `name` of a cell line or organism is HTML. The page escapes every other field, so a tag there would
// show as literal text.
test("markup appears only in HTML fields", () => {
  const found: string[] = [];
  function check(value: unknown, path: string) {
    if (typeof value === "string" && HTML_TAG_RE.test(value))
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

test("map places have unique ids, real coordinates, and records in the directory", () => {
  const seen = new Set<string>();
  const found: string[] = [];
  for (const place of catalog.places) {
    const [lat, lon] = place.at;
    if (seen.has(place.id) || !seen.add(place.id))
      found.push(`${place.id}: duplicate id`);
    if (!/^[a-z0-9-]+$/.test(place.id)) found.push(`${place.id}: unsafe id`);
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180))
      found.push(
        `${place.id}: coordinates out of range ${place.at.join(", ")}`,
      );
    if (!place.records.length) found.push(`${place.id}: no records`);
    if (new Set(place.records).size !== place.records.length)
      found.push(`${place.id}: a record is listed twice`);
    for (const id of place.records)
      if (!catalog.byId.has(id))
        found.push(`${place.id}: unknown record ${id}`);
  }
  problems("map place problems", found);
});

test("map collaborations join two different places through papers in the directory", () => {
  const places = new Set(catalog.places.map((p) => p.id));
  const pairs = new Set<string>();
  const found: string[] = [];
  for (const { between, papers } of catalog.collaborations) {
    const [a, b] = between;
    const key = [a, b].sort().join(" ");
    if (a === b) found.push(`${a}: collaborates with itself`);
    if (pairs.has(key) || !pairs.add(key)) found.push(`${key}: listed twice`);
    for (const id of between)
      if (!places.has(id)) found.push(`${key}: unknown place ${id}`);
    if (!papers.length) found.push(`${key}: no papers`);
    for (const id of papers)
      if (catalog.byId.get(id)?.type !== "paper")
        found.push(`${key}: ${id} is not a paper in the directory`);
  }
  problems("map collaboration problems", found);
});
