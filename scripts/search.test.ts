import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createQuery, searchText } from "../src/search.ts";
import type { DirectoryData } from "../src/types.ts";
import {
  catalogOf,
  entryById,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
  fixtureReagent,
  fixtureTool,
  fixtureUse,
  reagentClass,
} from "./fixtures.ts";

function searchIndexFor(partial: Partial<DirectoryData>) {
  const catalog = catalogOf(partial);
  return (id: string) => searchText(entryById(catalog, id), catalog);
}

test("highlighting matches the visible text of names containing punctuation", () => {
  const query = createQuery("r&d (v2)");
  const name = "R&D (v2) & partners";
  assert.ok(query.matches(name.toLowerCase()));
  assert.equal(
    query.highlight(name).markup,
    "<mark>R&amp;D</mark> <mark>(v2)</mark> &amp; partners",
  );
  assert.equal(createQuery("amp").highlight("R&D").markup, "R&amp;D");
});

test("highlighting prefers longer matches over shorter prefixes regardless of term order", () => {
  for (const [query, value, expected] of [
    ["cat catalog", "Catalog", "<mark>Catalog</mark>"],
    ["cat CAT catalog", "Catalog cat", "<mark>Catalog</mark> <mark>cat</mark>"],
    ["a+ a+b", "A+B", "<mark>A+B</mark>"],
    ["(v1) (v1)b", "(v1)b", "<mark>(v1)b</mark>"],
  ] as const) {
    assert.equal(createQuery(query).highlight(value).markup, expected, query);
  }
});

test("one-letter search terms filter results and keep their original display", () => {
  const query = createQuery("  X   lab ");
  assert.ok(query.matches("lab x"));
  assert.equal(query.matches("lab y"), false);
  assert.equal(query.matchesName("X"), false);
  assert.equal(query.highlight("Lab X").markup, "<mark>Lab</mark> X");
});

test("an antibody is found by its RRID, with or without the prefix", () => {
  const indexOf = searchIndexFor({
    antibodies: [fixtureAntibody("a-fixture-rrid", { rrid: "AB_0000000" })],
  });
  const indexed = indexOf("a-fixture-rrid");
  for (const input of ["AB_0000000", "RRID:AB_0000000", "rrid:ab_0000000"])
    assert.ok(createQuery(input).matches(indexed), input);
});

test("searchText indexes antibody host, vendorVal and usesNote", () => {
  const indexOf = searchIndexFor({
    antibodies: [
      fixtureAntibody("a-fixture-details", {
        host: "Rabbit monoclonal (clone EPR9999)",
        vendorVal: "Knockout-validated in HAP1",
        usesNote: "Specificity confirmed by peptide block",
      }),
    ],
  });
  const indexed = indexOf("a-fixture-details");
  for (const input of [
    "monoclonal",
    "EPR9999",
    "Knockout-validated",
    "HAP1",
    "peptide block",
  ])
    assert.ok(createQuery(input).matches(indexed), input);
});

test("searchText indexes model keywords, caveat, and confirm", () => {
  const indexOf = searchIndexFor({
    cellLines: [
      fixtureCellLine("c-fixture-meta", {
        name: "Fixture line",
        keywords: "hESC haploinsufficiency",
        caveat: "Heterozygous clone only",
        confirm: "Request genotype sheet before shipping.",
      }),
    ],
    organisms: [
      fixtureOrganism("o-fixture-meta", {
        name: "Fixture strain",
        caveat: "Embryonic lethal homozygote",
      }),
    ],
  });

  const cellIndexed = indexOf("c-fixture-meta");
  for (const input of [
    "hESC",
    "haploinsufficiency",
    "heterozygous clone",
    "genotype sheet",
  ])
    assert.ok(createQuery(input).matches(cellIndexed), input);

  const organismIndexed = indexOf("o-fixture-meta");
  assert.ok(createQuery("embryonic lethal").matches(organismIndexed));
});

test("searchText indexes citation au for empty-author refs, paper group, reagent class, and tool kind", () => {
  const paper = fixturePaper("p-fixture-no-authors", {
    au: "SolitaryAuthor X",
    authors: [],
  });
  const indexOf = searchIndexFor({
    papers: [paper],
    datasets: [fixtureDataset("d-fixture-empty-ref", { refs: [paper.pmid] })],
    reagents: [fixtureReagent("rg-fixture-class")],
    tools: [fixtureTool("t-fixture-sw", { kind: "software" })],
  });

  assert.ok(
    createQuery("SolitaryAuthor").matches(indexOf("d-fixture-empty-ref")),
  );
  assert.ok(
    createQuery(content.taxonomy.paperGroups[paper.group].name).matches(
      indexOf("p-fixture-no-authors"),
    ),
  );
  assert.ok(
    createQuery(content.taxonomy.reagentClasses[reagentClass]).matches(
      indexOf("rg-fixture-class"),
    ),
  );
  assert.ok(createQuery("software").matches(indexOf("t-fixture-sw")));
});

test("searchText indexes paper lang, paper milestone and resource link labels", () => {
  const indexOf = searchIndexFor({
    papers: [
      fixturePaper("p-fixture-meta", {
        lang: "Japanese",
        milestone: "First longitudinal cohort",
      }),
    ],
    datasets: [
      fixtureDataset("d-fixture-links", {
        links: [
          {
            label: "Supplementary count matrix",
            url: "https://directory.test/url-only-token",
          },
        ],
      }),
    ],
  });

  const paperIndexed = indexOf("p-fixture-meta");
  for (const input of ["Japanese", "longitudinal cohort"])
    assert.ok(createQuery(input).matches(paperIndexed), input);

  const datasetIndexed = indexOf("d-fixture-links");
  assert.ok(createQuery("count matrix").matches(datasetIndexed));
  assert.equal(createQuery("url-only-token").matches(datasetIndexed), false);
});

test("searchText indexes non-excluded uses and omits excluded uses", () => {
  const indexOf = searchIndexFor({
    antibodies: [
      fixtureAntibody("a-fixture-uses", {
        uses: [
          fixtureUse({
            status: "verified",
            au: "Kowalski M",
            lab: "Northstar Chromatin Lab",
            app: "CUT&Tag",
            sample: "Primary cortical neurons",
            pmid: 99123456,
            doi: "10.5555/use-verified-doi",
          }),
          fixtureUse({
            status: "listed",
            au: "Okafor C",
            lab: "Bayside Proteomics",
            app: "Co-IP",
            sample: "HEK293T nuclear extract",
            doi: "10.5555/use-listed-doi",
          }),
          fixtureUse({
            status: "excluded",
            au: "ExcludedAuthor Z",
            lab: "ExcludedLabName",
            app: "ExcludedAssay",
            sample: "ExcludedSampleType",
            pmid: 99887766,
            doi: "10.5555/use-excluded-doi",
          }),
        ],
      }),
    ],
    reagents: [
      fixtureReagent("rg-fixture-uses", {
        uses: [
          fixtureUse({
            status: "partial",
            au: "Sato K",
            lab: "Midtown Assay Core",
            app: "Pull-down",
            sample: "Induced neurons",
            pmid: 99234567,
            doi: "10.5555/use-reagent-doi",
          }),
        ],
      }),
    ],
  });

  const abIndexed = indexOf("a-fixture-uses");
  for (const input of [
    "Kowalski",
    "Northstar Chromatin",
    "CUT&Tag",
    "cortical neurons",
    "99123456",
    "10.5555/use-verified-doi",
    "Okafor",
    "Bayside Proteomics",
    "Co-IP",
    "HEK293T",
    "10.5555/use-listed-doi",
  ])
    assert.ok(createQuery(input).matches(abIndexed), `should match ${input}`);

  for (const input of [
    "ExcludedAuthor",
    "ExcludedLabName",
    "ExcludedAssay",
    "ExcludedSampleType",
    "99887766",
    "10.5555/use-excluded-doi",
  ])
    assert.equal(
      createQuery(input).matches(abIndexed),
      false,
      `should not match excluded ${input}`,
    );

  const rgIndexed = indexOf("rg-fixture-uses");
  for (const input of [
    "Sato",
    "Midtown Assay Core",
    "Pull-down",
    "Induced neurons",
    "99234567",
    "10.5555/use-reagent-doi",
  ])
    assert.ok(createQuery(input).matches(rgIndexed), input);
});
