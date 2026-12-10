// data.json and llms.txt for AI agents and scripts. Run with `pnpm test`; pnpm test:example
// runs them on examples/content/ too.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog, type Catalog } from "../src/catalog.ts";
import { ACCESS, HTML_TAG_RE } from "../src/presentation.ts";
import {
  DATA_FILE,
  LLMS_FILE,
  agentFiles,
  dataJson,
  llmsTxt,
} from "./agent-files.ts";
import { SITE_FILES, renderTemplate } from "./build.ts";
import {
  catalogOf,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
  fixturePublication,
  fixtureReagent,
  fixtureUse,
} from "./fixtures.ts";

const catalog = createCatalog(content);
const files = agentFiles(catalog);

function recordIn(cat: Catalog, id: string) {
  const record = dataJson(cat).records.find((r) => r.id === id);
  assert.ok(record, `${id} is in ${DATA_FILE}`);
  return record;
}

function llmsLineFor(cat: Catalog, id: string) {
  const line = llmsTxt(dataJson(cat))
    .split("\n")
    .find((l) => l.includes("`" + id + "`"));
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
  const antibody = fixtureAntibody("a-fixture-excluded", {
    uses: [
      fixtureUse({ status: "excluded", note: "Different catalog number" }),
    ],
  });
  const record = recordIn(catalogOf({ antibodies: [antibody] }), antibody.id);
  assert.equal(record.uses?.[0]?.countsAsEvidence, false);
  assert.equal(record.evidence?.reportedUses, 0);
});

test("record text is plain, with no display markup", () => {
  for (const [name, text] of Object.entries(files))
    assert.equal(text.match(HTML_TAG_RE), null, name);
});

test("plain-text fields are published exactly as curated", () => {
  const notes = "Ages < 5 or > 10 years; p<0.05; IC50<b and c>d";
  const paper = fixturePaper("p-fixture-signs", { notes });
  const record = recordIn(catalogOf({ papers: [paper] }), paper.id);
  assert.equal(record.type, "paper");
  assert.equal(record.notes, notes);
});

test("an organism's HTML name is published as plain text", () => {
  const organism = fixtureOrganism("o-fixture-html", {
    name: "<i>Gene</i><sup>tm1</sup> mice",
  });
  const record = recordIn(catalogOf({ organisms: [organism] }), organism.id);
  assert.equal(record.type, "organism");
  assert.equal(record.name, "Gene tm1 mice");
  assert.equal(record.title, "Gene tm1 mice");
});

test("an antibody's RRID reads verbatim in llms.txt", () => {
  const antibody = fixtureAntibody("a-fixture-rrid", { rrid: "AB_0000000" });
  const line = llmsLineFor(catalogOf({ antibodies: [antibody] }), antibody.id);
  assert.ok(line.includes("`RRID:AB_0000000`"), line);
});

test("cited publications include id/title for listed papers and authors for citation stubs", () => {
  const listedPaper = fixturePaper("p-fixture-cited", {
    title: "Listed cited paper",
  });
  const stubDoi = "10.0000/fixture-stub" as const;
  const stub = fixturePublication({
    pmid: undefined,
    doi: stubDoi,
    au: "Stub A",
    authors: ["Stub A", "Stub Z"],
    url: "https://directory.test/stub",
  });
  const reagent = fixtureReagent("rg-fixture-cites", {
    refs: [listedPaper.pmid, stubDoi],
  });
  const record = recordIn(
    catalogOf({
      papers: [listedPaper],
      citationStubs: [stub],
      reagents: [reagent],
    }),
    reagent.id,
  );
  assert.equal(record.refs[0]?.id, listedPaper.id);
  assert.equal(record.refs[0]?.title, "Listed cited paper");
  assert.equal(record.refs[1]?.id, undefined);
  assert.deepEqual(record.refs[1]?.authors, ["Stub A", "Stub Z"]);
});

test("llms.txt lists every record id once, one record per line", () => {
  const lines = files[LLMS_FILE].split("\n");
  for (const { id } of catalog.all) {
    const matches = lines.filter((l) => l.includes("`" + id + "`"));
    assert.equal(matches.length, 1, id);
    assert.match(matches[0] ?? "", /^- /, id);
  }
});

test("llms.txt escapes Markdown characters and collapses newlines across header metadata and records", () => {
  const paper = fixturePaper("p-fixture-brackets", {
    title: "A [bracketed]\n*starred* title",
    url: "https://directory.test/a (b)",
    kind: "",
  });
  const cat = catalogOf(
    { papers: [paper] },
    {
      site: {
        ...content.site,
        title: "Gene [Dir]\n*v2*",
        description: "Line one\n> injected *quote*",
        organization: {
          name: "Org [A]\n_Lab_",
          url: "https://directory.test/org",
        },
      },
    },
  );
  const text = llmsTxt(dataJson(cat));
  assert.ok(text.includes("# Gene \\[Dir\\] \\*v2\\*\n\n"), text);
  assert.ok(text.includes("> Line one > injected \\*quote\\*\n\n"), text);
  assert.ok(
    text.includes(
      "Compiled for the Org \\[A\\] \\_Lab\\_ (https://directory.test/org).",
    ),
    text,
  );
  const expectedStudyType = content.taxonomy.paperGroups[paper.group].name;
  assert.ok(
    text.includes(
      `- [A \\[bracketed\\] \\*starred\\* title](https://directory.test/a%20%28b%29) \`p-fixture-brackets\`: Fixture A 2026, Fixture journal; ${expectedStudyType}`,
    ),
    text,
  );
});

test("llms.txt omits redundant or empty where when it duplicates howToGet", () => {
  const cases = ["Ask the authors", "  ask the authors  ", "   "].map(
    (where, i) =>
      fixtureCellLine(`c-fixture-where-${i}`, {
        name: `Fixture where ${i}`,
        access: "authors",
        where,
      }),
  );
  const cat = catalogOf({ cellLines: cases });
  for (const record of cases) {
    const line = llmsLineFor(cat, record.id);
    assert.ok(line.includes("Ask the authors"), line);
    assert.equal(line.includes("Ask the authors ("), false, line);
  }
});

test("llms.txt keeps parenthetical where when it adds detail beyond howToGet", () => {
  const dataset = fixtureDataset("d-fixture-geo", {
    access: "open",
    where: "GEO",
  });
  const authorContact = fixtureCellLine("c-fixture-contact-where", {
    name: "Fixture contact line",
    access: "authors",
    where: "contact@directory.test",
  });
  const cat = catalogOf({ datasets: [dataset], cellLines: [authorContact] });
  assert.ok(llmsLineFor(cat, dataset.id).includes("Open online (GEO)"));
  assert.ok(
    llmsLineFor(cat, authorContact.id).includes(
      "Ask the authors (contact@directory.test)",
    ),
  );
});

test("llms.txt never repeats an access label as its own parenthetical where", () => {
  for (const { name } of ACCESS) {
    assert.equal(files[LLMS_FILE].includes(`${name} (${name})`), false, name);
  }
});

test("agentFiles serializes data.json cleanly and index.html links every site file", async () => {
  const template = await renderTemplate();
  assert.deepEqual(
    ["index.html", ...Object.keys(files)].sort(),
    [...SITE_FILES].sort(),
  );
  for (const file of [DATA_FILE, LLMS_FILE])
    assert.ok(template.includes(`href="${file}"`), file);
  const parsed: unknown = JSON.parse(files[DATA_FILE]);
  assert.deepEqual(parsed, JSON.parse(JSON.stringify(dataJson(catalog))));
});
