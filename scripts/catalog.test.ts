import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { SPECIES_ORDER, sortSpecies, type Catalog } from "../src/catalog.ts";
import { shortCitation } from "../src/presentation.ts";
import type { PaperGroup } from "../src/types.ts";
import {
  catalogOf,
  entryById,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
  fixturePublication,
  fixtureReagent,
  fixtureUse,
  omit,
} from "./fixtures.ts";

function linkedIds(catalog: Catalog, id: string) {
  return catalog.relatedTo(entryById(catalog, id)).linked.map((r) => r.id);
}

test("sortSpecies orders known species by SPECIES_ORDER and unknown species alphabetically afterward", () => {
  const input = [
    "Zebra finch",
    "Yeast",
    "axolotl",
    "Mouse",
    "Chicken",
    "Human",
    "C. elegans",
    "Ferret",
  ];
  const snapshot = [...input];
  const ordered = sortSpecies(input);

  assert.deepEqual(input, snapshot, "does not mutate input");
  assert.deepEqual(ordered, [
    "Human",
    "Mouse",
    "C. elegans",
    "Yeast",
    "axolotl",
    "Chicken",
    "Ferret",
    "Zebra finch",
  ]);
  assert.ok(ordered.indexOf("Human") < ordered.indexOf("axolotl"));
  assert.ok(
    ordered.indexOf(SPECIES_ORDER.at(-1) ?? "Yeast") <
      ordered.indexOf("axolotl"),
  );
});

test("antibody deriveSpecies matches tokenized species names in canonical order without substring false positives", () => {
  const cases: readonly [
    id: string,
    react: string,
    expected: readonly string[],
  ][] = [
    ["a-sp-celegans", "C. elegans", ["C. elegans"]],
    ["a-sp-nospace", "Human, C.elegans", ["Human", "C. elegans"]],
    ["a-sp-nodot", "C elegans", ["C. elegans"]],
    [
      "a-sp-dedup",
      "c. elegans, human, HUMAN, C.  elegans",
      ["Human", "C. elegans"],
    ],
    ["a-sp-all", SPECIES_ORDER.join(", "), SPECIES_ORDER],
    ["a-sp-false-pos", "Human (ratio, stratum, curation, RAT1)", ["Human"]],
    ["a-sp-none", "ratio, stratum, curation", []],
    ["a-sp-empty", " --- ", []],
    ["a-sp-rat", "Mouse (as used), rat", ["Mouse", "Rat"]],
  ];
  const catalog = catalogOf({
    antibodies: cases.map(([id, react]) => fixtureAntibody(id, { react })),
  });

  for (const [id, , expected] of cases) {
    assert.deepEqual(entryById(catalog, id).species, expected, id);
  }
});

test("createCatalog canonicalizes species order, derives clinical paper species, and materializes derived publication URLs", () => {
  const clinicalGroup = (
    Object.keys(content.taxonomy.paperGroups) as PaperGroup[]
  ).find((group) => content.taxonomy.paperGroups[group].clinical);

  const catalog = catalogOf({
    papers: [
      fixturePaper("p-derived-pmid", { pmid: 99002101, url: undefined }),
      fixturePaper("p-derived-doi", {
        pmid: undefined,
        doi: "10.5555/derived-doi",
        url: undefined,
      }),
      ...(clinicalGroup
        ? [
            omit(
              fixturePaper("p-clinical", {
                pmid: 99002104,
                group: clinicalGroup,
              }),
              "species",
            ),
          ]
        : []),
    ],
    citationStubs: [
      fixturePublication({ pmid: 99002103, url: undefined }),
      fixturePublication({
        pmid: undefined,
        doi: "10.5555/derived-stub-doi",
        url: undefined,
      }),
    ],
    datasets: [
      fixtureDataset("d-species-canonical", {
        species: ["Mouse", "Human", "Mouse"],
      }),
    ],
  });

  assert.equal(
    entryById(catalog, "p-derived-pmid").url,
    "https://pubmed.ncbi.nlm.nih.gov/99002101/",
  );
  assert.equal(
    entryById(catalog, "p-derived-doi").url,
    "https://doi.org/10.5555/derived-doi",
  );
  if (clinicalGroup) {
    assert.deepEqual(entryById(catalog, "p-clinical").species, ["Human"]);
  }
  assert.equal(
    catalog.citation(99002103).url,
    "https://pubmed.ncbi.nlm.nih.gov/99002103/",
  );
  assert.equal(
    catalog.citation("10.5555/derived-stub-doi").url,
    "https://doi.org/10.5555/derived-stub-doi",
  );
  assert.deepEqual(entryById(catalog, "d-species-canonical").species, [
    "Human",
    "Mouse",
  ]);
});

test("a reference-only publication resolves by both its PMID and DOI", () => {
  const doi = "10.5555/test-reference" as const;
  const stub = fixturePublication({
    pmid: 99000001,
    doi,
    url: "https://example.org/reference",
  });
  const catalog = catalogOf({ citationStubs: [stub] });
  assert.deepEqual(catalog.citation(stub.pmid), stub);
  assert.equal(catalog.citation(stub.pmid), catalog.citation(doi));
});

test("an extra identifier supplied by a reference-only entry resolves to the full paper", () => {
  const paper = fixturePaper("p-fixture-paper", { pmid: 99000501 });
  const doi = "10.5555/test-alternate-identifier" as const;
  const catalog = catalogOf({
    papers: [paper],
    citationStubs: [
      fixturePublication({
        pmid: paper.pmid,
        doi,
        authors: [],
        url: "https://example.org/abstract",
      }),
    ],
  });
  assert.equal(catalog.citation(doi), catalog.citation(paper.pmid));
  assert.equal(catalog.citation(doi), entryById(catalog, paper.id));
});

test("two full papers cannot claim the same publication identifier", () => {
  const paper = fixturePaper("p-fixture-paper", { pmid: 99000502 });
  assert.throws(
    () =>
      catalogOf({
        papers: [paper, { ...paper, id: "p-conflicting-fixture" }],
      }),
    { message: `Conflicting publication identifier: ${paper.pmid}` },
  );
});

test("createCatalog rejects two conflicting citationStubs sharing an identifier", () => {
  assert.throws(
    () =>
      catalogOf({
        citationStubs: [
          fixturePublication({
            pmid: 99002201,
            au: "Stub One",
            year: 2024,
            url: undefined,
          }),
          fixturePublication({
            pmid: 99002201,
            au: "Stub Two",
            year: 2025,
            url: undefined,
          }),
        ],
      }),
    { message: "Conflicting publication identifier: 99002201" },
  );
});

test("relatedTo cross-links papers and resources through refs and non-excluded uses by PMID or DOI", () => {
  const paperPmid = 99001001;
  const paperDoi = "10.5555/use-cross-link" as const;
  const catalog = catalogOf({
    papers: [
      fixturePaper("p-use-target", { pmid: paperPmid, doi: paperDoi }),
      fixturePaper("p-citing", { pmid: 99001003, refs: [paperPmid] }),
    ],
    reagents: [
      fixtureReagent("rg-ref-only", { species: ["Mouse"], refs: [paperPmid] }),
    ],
    antibodies: [
      fixtureAntibody("a-use-pmid", {
        uses: [fixtureUse({ status: "verified", pmid: paperPmid })],
      }),
      fixtureAntibody("a-use-doi", {
        uses: [fixtureUse({ status: "listed", doi: paperDoi })],
      }),
      fixtureAntibody("a-use-excluded", {
        uses: [
          fixtureUse({
            status: "excluded",
            pmid: paperPmid,
            doi: paperDoi,
            note: "Excluded citation",
          }),
        ],
      }),
      fixtureAntibody("a-use-unindexed-1", {
        uses: [
          fixtureUse({
            status: "verified",
            pmid: 99009998,
            doi: "10.5555/not-indexed",
          }),
        ],
      }),
      fixtureAntibody("a-use-unindexed-2", {
        uses: [
          fixtureUse({
            status: "verified",
            pmid: 99009998,
            doi: "10.5555/not-indexed",
          }),
        ],
      }),
    ],
  });

  const linkedGroup = [
    "p-use-target",
    "p-citing",
    "a-use-pmid",
    "a-use-doi",
    "rg-ref-only",
  ];
  for (const id of linkedGroup) {
    assert.deepEqual(
      linkedIds(catalog, id),
      linkedGroup.filter((other) => other !== id),
      id,
    );
  }
  assert.deepEqual(linkedIds(catalog, "a-use-excluded"), []);
  assert.deepEqual(linkedIds(catalog, "a-use-unindexed-1"), []);
  // Works on cloned resources by id, not object identity.
  assert.deepEqual(
    catalog
      .relatedTo({ ...entryById(catalog, "p-use-target") })
      .linked.map((r) => r.id),
    linkedGroup.slice(1),
  );

  assert.throws(() => catalog.citation(99009998), {
    message: "Unknown publication: 99009998",
  });
  assert.throws(() => catalog.citation("10.5555/not-indexed"), {
    message: "Unknown publication: 10.5555/not-indexed",
  });
});

test("relatedTo cross-links resources sharing an indexed citation stub via uses", () => {
  const stubPmid = 99001002;
  const stubDoi = "10.5555/use-stub-link" as const;
  const catalog = catalogOf({
    citationStubs: [
      fixturePublication({
        pmid: stubPmid,
        doi: stubDoi,
        au: "Stub A",
        authors: ["Stub A"],
        year: 2025,
        jr: "Stub journal",
        url: "https://directory.test/stub",
      }),
    ],
    organisms: [
      fixtureOrganism("o-stub-ref", {
        name: "Stub organism",
        refs: [stubPmid],
      }),
    ],
    antibodies: [
      fixtureAntibody("a-stub-use", {
        uses: [fixtureUse({ status: "partial", doi: stubDoi })],
      }),
    ],
    cellLines: [
      fixtureCellLine("c-stub-excluded", {
        name: "Excluded stub cell line",
        uses: [fixtureUse({ status: "excluded", pmid: stubPmid })],
      }),
    ],
  });

  assert.deepEqual(linkedIds(catalog, "o-stub-ref"), ["a-stub-use"]);
  assert.deepEqual(linkedIds(catalog, "a-stub-use"), ["o-stub-ref"]);
  assert.deepEqual(linkedIds(catalog, "c-stub-excluded"), []);
});

test("shortCitation returns plain text preserving multi-word surnames and single-word author names", () => {
  const cases: readonly [au: string, year: number, expected: string][] = [
    ["Smith J", 2024, "Smith 2024"],
    ["Yüksel Ülker A", 2023, "Yüksel Ülker 2023"],
    ["van der Lugt M", 2025, "van der Lugt 2025"],
    ["  de la Cruz AB  ", 2024, "de la Cruz 2024"],
    ["Correction", 2025, "Correction 2025"],
    ["IMPC", 2024, "IMPC 2024"],
    ["O'Brien & Co J", 2025, "O'Brien & Co 2025"],
  ];

  for (const [au, year, expected] of cases) {
    assert.equal(
      shortCitation(fixturePublication({ au, authors: [au], year })),
      expected,
      au,
    );
  }
});
