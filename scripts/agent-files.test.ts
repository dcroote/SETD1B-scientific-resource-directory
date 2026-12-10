// data.json and llms.txt for AI agents and scripts. Run with `pnpm test`; pnpm test:example
// runs them on examples/content/ too.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { ACCESS } from "../src/presentation.ts";
import type { DirectoryData } from "../src/types.ts";
import { DATA_FILE, LLMS_FILE, agentFiles, dataJson } from "./agent-files.ts";
import { SITE_FILES, buildSite } from "./build.ts";
import {
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
  fixtureReagent,
} from "./fixtures.ts";

const catalog = createCatalog(content);
const files = agentFiles(catalog);

// The parts of a published record these tests read.
interface PublishedRecord {
  id: string;
  title: string;
  name?: string;
  notes?: string;
  evidence?: { reportedUses: number };
  uses?: { countsAsEvidence: boolean }[];
  refs: { authors: string[] }[];
}
// The files made from this directory's data plus the entries a test adds.
function filesWith(addEntries: (data: DirectoryData) => void) {
  const data = structuredClone(content.data);
  addEntries(data);
  return agentFiles(createCatalog({ ...content, data }));
}
// A record as data.json publishes it.
function published(fileSet: typeof files, id: string) {
  const { records } = JSON.parse(fileSet[DATA_FILE]) as {
    records: PublishedRecord[];
  };
  const record = records.find((r) => r.id === id);
  assert.ok(record, `${id} is in ${DATA_FILE}`);
  return record;
}
// A record's line in llms.txt.
function llmsLineFor(fileSet: typeof files, id: string) {
  const line = fileSet[LLMS_FILE].split("\n").find((l) =>
    l.includes("`" + id + "`"),
  );
  assert.ok(line, `${id} is in ${LLMS_FILE}`);
  return line;
}

test("data.json lists every record once, in the page's order", () => {
  assert.deepEqual(
    dataJson(catalog).records.map((r) => r.id),
    catalog.all.map((r) => r.id),
  );
});

test("excluded uses stay listed but do not count as evidence", () => {
  const antibody = {
    ...fixtureAntibody("a-fixture-excluded"),
    uses: [
      {
        status: "excluded" as const,
        au: "Fixture A",
        year: 2026,
        jr: "Fixture journal",
        app: "WB",
        src: "Fixture",
        note: "Different catalog number",
      },
    ],
  };
  const record = published(
    filesWith((data) => data.antibodies.push(antibody)),
    antibody.id,
  );
  assert.equal(record.uses?.[0]?.countsAsEvidence, false);
  assert.equal(record.evidence?.reportedUses, 0);
});

test("record text is plain, with no display markup", () => {
  for (const [name, text] of Object.entries(files))
    assert.equal(text.match(/<\/?[a-z][^<>]*>/i), null, name);
});

test("plain-text fields are published exactly as curated", () => {
  const notes = "Ages < 5 or > 10 years; p<0.05; IC50<b and c>d";
  const paper = { ...fixturePaper("p-fixture-signs", 99000004), notes };
  const fileSet = filesWith((data) => data.papers.push(paper));
  assert.equal(published(fileSet, paper.id).notes, notes);
});

test("an organism's HTML name is published as plain text", () => {
  const organism = fixtureOrganism(
    "o-fixture-html",
    "<i>Gene</i><sup>tm1</sup> mice",
  );
  const record = published(
    filesWith((data) => data.organisms.push(organism)),
    organism.id,
  );
  assert.equal(record.name, "Gene tm1 mice");
  assert.equal(record.title, "Gene tm1 mice");
});

test("an antibody's RRID reads verbatim in llms.txt", () => {
  const antibody = { ...fixtureAntibody("a-fixture-rrid"), rrid: "AB_0000000" };
  const fileSet = filesWith((data) => data.antibodies.push(antibody));
  const line = llmsLineFor(fileSet, antibody.id);
  assert.ok(line.includes("`RRID:AB_0000000`"), line);
});

test("a cited publication carries its authors, also when it is not a listed paper", () => {
  const stub = {
    pmid: null,
    doi: "10.0000/fixture-stub" as const,
    au: "Stub A",
    authors: ["Stub A", "Stub Z"],
    year: 2026,
    jr: "Fixture journal",
    url: "https://directory.test/stub",
  };
  const reagent = {
    ...fixtureReagent("rg-fixture-cites", ["Human"]),
    refs: [stub.doi],
  };
  const fileSet = filesWith((data) => {
    data.citationStubs.push(stub);
    data.reagents.push(reagent);
  });
  assert.deepEqual(published(fileSet, reagent.id).refs[0]?.authors, [
    "Stub A",
    "Stub Z",
  ]);
});

test("llms.txt lists every record id once, one record per line", () => {
  const lines = files[LLMS_FILE].split("\n");
  for (const { id } of catalog.all) {
    const matches = lines.filter((l) => l.includes("`" + id + "`"));
    assert.equal(matches.length, 1, id);
    assert.match(matches[0] ?? "", /^- /, id);
  }
});

test("a title with Markdown characters cannot break its llms.txt link", () => {
  const paper = {
    ...fixturePaper("p-fixture-brackets", 99000003),
    title: "A [bracketed] *starred* title",
    url: "https://directory.test/a (b)",
  };
  const fileSet = filesWith((data) => data.papers.push(paper));
  assert.ok(
    fileSet[LLMS_FILE].includes(
      "- [A \\[bracketed\\] \\*starred\\* title](https://directory.test/a%20%28b%29)",
    ),
  );
});

test("llms.txt omits redundant or empty where when it duplicates howToGet", () => {
  const cases = ["Ask the authors", "  ask the authors  ", "   "].map(
    (where, i) => ({
      ...fixtureCellLine(`c-fixture-where-${i}`, `Fixture where ${i}`),
      access: "authors" as const,
      where,
    }),
  );
  const fileSet = filesWith((data) => data.cellLines.push(...cases));
  for (const record of cases) {
    const line = llmsLineFor(fileSet, record.id);
    assert.ok(line.includes("Ask the authors"), line);
    assert.equal(line.includes("Ask the authors ("), false, line);
  }
});

test("llms.txt keeps parenthetical where when it adds detail beyond howToGet", () => {
  const dataset = {
    ...fixtureDataset("d-fixture-geo"),
    access: "open" as const,
    where: "GEO",
  };
  const authorContact = {
    ...fixtureCellLine("c-fixture-contact-where", "Fixture contact line"),
    access: "authors" as const,
    where: "contact@directory.test",
  };
  const fileSet = filesWith((data) => {
    data.datasets.push(dataset);
    data.cellLines.push(authorContact);
  });
  const datasetLine = llmsLineFor(fileSet, dataset.id);
  const contactLine = llmsLineFor(fileSet, authorContact.id);
  assert.ok(datasetLine.includes("Open online (GEO)"), datasetLine);
  assert.ok(
    contactLine.includes("Ask the authors (contact@directory.test)"),
    contactLine,
  );
});

test("llms.txt never repeats an access label as its own parenthetical where", () => {
  for (const { name } of ACCESS) {
    assert.equal(files[LLMS_FILE].includes(`${name} (${name})`), false, name);
  }
});

test("the build publishes every site file, and the page links to the others", async () => {
  const site = await buildSite();
  assert.deepEqual(Object.keys(site).sort(), [...SITE_FILES].sort());
  for (const file of [DATA_FILE, LLMS_FILE])
    assert.ok(site["index.html"].includes(`href="${file}"`), file);
  JSON.parse(site[DATA_FILE]);
});
