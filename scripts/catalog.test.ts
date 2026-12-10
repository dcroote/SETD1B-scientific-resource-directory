import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { SPECIES_ORDER, createCatalog, type Catalog } from "../src/catalog.ts";
import { evaluateEvidence } from "../src/evidence.ts";
import { Html } from "../src/html.ts";
import { shortCitation } from "../src/presentation.ts";
import type { DirectoryData, Publication, Use } from "../src/types.ts";
import {
  fixtureAntibody,
  fixtureCellLine,
  fixtureOrganism,
  fixturePaper,
  fixtureReagent,
} from "./fixtures.ts";

function catalogWith(edit: (data: DirectoryData) => void) {
  const data = structuredClone(content.data);
  edit(data);
  return createCatalog({ ...content, data });
}

function entryById(catalog: Catalog, id: string) {
  const entry = catalog.all.find((r) => r.id === id);
  assert.ok(entry, `missing fixture ${id}`);
  return entry;
}

function linkedIds(catalog: Catalog, id: string) {
  return catalog.relatedTo(entryById(catalog, id)).linked.map((r) => r.id);
}

function fixtureUse(overrides: Partial<Use> = {}): Use {
  return {
    status: "verified",
    au: "Fixture A",
    year: 2026,
    jr: "Fixture journal",
    app: "WB",
    src: "Fixture",
    ...overrides,
  };
}

function publication(au: string, year: number): Publication {
  return {
    pmid: 99002001,
    au,
    authors: [au],
    year,
    jr: "Fixture journal",
    url: "https://directory.test/pub",
  };
}

test("antibody deriveSpecies matches tokenized species names in canonical order without substring false positives", () => {
  const cases: readonly [id: string, react: string, expected: string[]][] = [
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
  const catalog = catalogWith((data) => {
    for (const [id, react] of cases)
      data.antibodies.push(fixtureAntibody(id, react));
  });

  for (const [id, , expected] of cases) {
    assert.deepEqual(entryById(catalog, id).species, expected, id);
  }
});

test("relatedTo cross-links papers and resources through refs and non-excluded uses by PMID or DOI", () => {
  const paperPmid = 99001001;
  const paperDoi = "10.5555/use-cross-link" as const;
  const catalog = catalogWith((data) => {
    data.papers.push(
      { ...fixturePaper("p-use-target", paperPmid), doi: paperDoi },
      { ...fixturePaper("p-citing", 99001003), refs: [paperPmid] },
    );
    data.reagents.push({
      ...fixtureReagent("rg-ref-only", ["Mouse"]),
      refs: [paperPmid],
    });
    data.antibodies.push(
      {
        ...fixtureAntibody("a-use-pmid"),
        uses: [fixtureUse({ status: "verified", pmid: paperPmid })],
      },
      {
        ...fixtureAntibody("a-use-doi"),
        uses: [fixtureUse({ status: "listed", doi: paperDoi })],
      },
      {
        ...fixtureAntibody("a-use-excluded"),
        uses: [
          fixtureUse({
            status: "excluded",
            pmid: paperPmid,
            doi: paperDoi,
            note: "Excluded citation",
          }),
        ],
      },
      {
        ...fixtureAntibody("a-use-unindexed-1"),
        uses: [
          fixtureUse({
            status: "verified",
            pmid: 99009998,
            doi: "10.5555/not-indexed",
          }),
        ],
      },
      {
        ...fixtureAntibody("a-use-unindexed-2"),
        uses: [
          fixtureUse({
            status: "verified",
            pmid: 99009998,
            doi: "10.5555/not-indexed",
          }),
        ],
      },
    );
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
  // Works on cloned rows (e.g. DirectoryRow) by id, not object identity.
  assert.deepEqual(
    catalog
      .relatedTo({ ...entryById(catalog, "p-use-target") })
      .linked.map((r) => r.id),
    linkedGroup.slice(1),
  );

  assert.throws(() => catalog.citation(99009998), {
    message: "Unknown publication 99009998",
  });
  assert.throws(() => catalog.citation("10.5555/not-indexed"), {
    message: "Unknown publication 10.5555/not-indexed",
  });
});

test("relatedTo cross-links resources sharing an indexed citation stub via uses", () => {
  const stubPmid = 99001002;
  const stubDoi = "10.5555/use-stub-link" as const;
  const catalog = catalogWith((data) => {
    data.citationStubs.push({
      pmid: stubPmid,
      doi: stubDoi,
      au: "Stub A",
      authors: ["Stub A"],
      year: 2025,
      jr: "Stub journal",
      url: "https://directory.test/stub",
    });
    data.organisms.push({
      ...fixtureOrganism("o-stub-ref", "Stub organism"),
      refs: [stubPmid],
    });
    data.antibodies.push({
      ...fixtureAntibody("a-stub-use"),
      uses: [fixtureUse({ status: "partial", doi: stubDoi })],
    });
    data.cellLines.push({
      ...fixtureCellLine("c-stub-excluded", "Excluded stub cell line"),
      uses: [fixtureUse({ status: "excluded", pmid: stubPmid })],
    });
  });

  assert.deepEqual(linkedIds(catalog, "o-stub-ref"), ["a-stub-use"]);
  assert.deepEqual(linkedIds(catalog, "a-stub-use"), ["o-stub-ref"]);
  assert.deepEqual(linkedIds(catalog, "c-stub-excluded"), []);
});

test("score-0 evidence wording stays neutral across access types without claiming a vendor citation search", () => {
  const catalog = catalogWith((data) => {
    data.antibodies.push(fixtureAntibody("a-score0-vendor"));
    data.organisms.push(
      fixtureOrganism("o-score0-repo", "Repository organism"),
    );
    data.cellLines.push(
      {
        ...fixtureCellLine("c-score0-authors", "Author cell line"),
        access: "authors",
      },
      {
        ...fixtureCellLine("c-score0-excluded", "Excluded-only cell line"),
        uses: [fixtureUse({ status: "excluded" })],
      },
    );
    data.reagents.push(
      fixtureReagent("rg-score0-vendor", ["Human"]),
      {
        ...fixtureReagent("rg-score0-open", ["Human"]),
        access: "open",
        url: "https://directory.test/rg-score0-open",
      },
      {
        ...fixtureReagent("rg-score0-clinician", ["Human"]),
        access: "clinician",
        url: "https://directory.test/rg-score0-clinician",
      },
    );
  });

  const expected = `No published use in the ${catalog.fullTextPapers} full-text ${content.site.gene} papers is listed yet.`;
  const ids = [
    "a-score0-vendor",
    "rg-score0-vendor",
    "o-score0-repo",
    "c-score0-authors",
    "c-score0-excluded",
    "rg-score0-open",
    "rg-score0-clinician",
  ];

  for (const id of ids) {
    const evidence = evaluateEvidence(entryById(catalog, id), catalog);
    assert.ok(evidence, id);
    assert.equal(evidence.score, 0, id);
    assert.equal(evidence.explanation, expected, id);
  }
});

test("shortCitation returns escaped Html preserving multi-word surnames and single-word author names", () => {
  const cases: readonly [au: string, year: number, markup: string][] = [
    ["Smith J", 2024, "Smith 2024"],
    ["Yüksel Ülker A", 2023, "Yüksel Ülker 2023"],
    ["van der Lugt M", 2025, "van der Lugt 2025"],
    ["  de la Cruz AB  ", 2024, "de la Cruz 2024"],
    ["Correction", 2025, "Correction 2025"],
    ["IMPC", 2024, "IMPC 2024"],
    ["O'Brien & Co J", 2025, "O&#39;Brien &amp; Co 2025"],
  ];

  for (const [au, year, markup] of cases) {
    const rendered = shortCitation(publication(au, year));
    assert.ok(rendered instanceof Html, au);
    assert.equal(rendered.markup, markup, au);
  }
});
