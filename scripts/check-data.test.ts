// Integrity checks that apply to any directory's data. They run on the curated data in
// content/data/ and on the example dataset in examples/data.ts. Checks about particular
// records belong in content/data.test.ts.
// Run with `pnpm test`. These catch mistakes the page would render silently.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createDirectoryData } from "../content/data/index.ts";
import { createExampleData } from "../examples/data.ts";
import { COLUMNS, createCatalog } from "../src/catalog.ts";
import type { DirectoryData, Publication } from "../src/types.ts";

const datasets: [name: string, create: () => DirectoryData][] = [
  ["curated data", createDirectoryData],
  ["example data", createExampleData],
];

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

const problems = (label: string, list: string[]) =>
  assert.equal(list.length, 0, `${label}:\n  ${list.join("\n  ")}`);

for (const [name, createData] of datasets) {
  describe(name, () => {
    const catalog = createCatalog(createData());

    test("every entry has a unique id", () => {
      const seen = new Set<string>();
      problems(
        "duplicate ids",
        catalog.all
          .map((r) => r.id)
          .filter((id) => seen.has(id) || !seen.add(id)),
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
      const areas = new Set(catalog.AREAS.map((a) => a.id));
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

    test("every entry sits in a known At a glance column", () => {
      const cols = new Set<string>(COLUMNS);
      problems(
        "unknown columns",
        catalog.all
          .filter((r) => !cols.has(r.col))
          .map((r) => `${r.id}: ${r.col}`),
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
              r.species.some(
                (name) => typeof name !== "string" || !name.trim(),
              ),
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
        if (paper.pmid !== null)
          assert.equal(catalog.citation(paper.pmid), paper);
        if (paper.doi) assert.equal(catalog.citation(paper.doi), paper);
      }
    });

    test("every use has a known evidence status", () => {
      problems(
        "bad use status",
        catalog.all.flatMap((r) =>
          ("uses" in r ? r.uses : [])
            .filter((u) => !USE_STATUS.has(u.status))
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

    test("entry links use https", () => {
      problems(
        "non-https links",
        catalog.all
          .filter((r) => r.url && !r.url.startsWith("https://"))
          .map((r) => `${r.id}: ${r.url}`),
      );
    });

    test("asOf is a date", () => {
      assert.ok(
        !Number.isNaN(new Date(catalog.asOf).getTime()),
        `asOf is not a date: ${catalog.asOf}`,
      );
    });
    test("a reference-only publication resolves by both its PMID and DOI", () => {
      const data = createData();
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
      const catalog = createCatalog(data);
      assert.equal(catalog.citation(stub.pmid), stub);
      assert.equal(catalog.citation(stub.doi), stub);
    });

    test("an extra identifier supplied by a reference-only entry resolves to the full paper", () => {
      const data = createData();
      const paper = data.papers.find((p) => p.pmid !== null);
      assert.ok(paper);
      delete paper.doi;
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
      const catalog = createCatalog(data);
      assert.equal(catalog.citation(doi), catalog.citation(paper.pmid));
    });

    test("two full papers cannot claim the same publication identifier", () => {
      const data = createData();
      const paper = data.papers.find((p) => p.pmid !== null);
      assert.ok(paper);
      data.papers.push({ ...paper, id: "p-conflicting-fixture" });
      assert.throws(() => createCatalog(data), {
        message: "Conflicting publication identifier: " + paper.pmid,
      });
    });
  });
}
