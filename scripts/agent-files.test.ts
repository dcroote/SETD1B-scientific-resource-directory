// data.json and llms.txt for AI agents and scripts. Run with `pnpm test`; pnpm test:example
// runs them on examples/content/ too.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { evaluateEvidence } from "../src/evidence.ts";
import {
  DATA_FILE,
  LLMS_FILE,
  agentFiles,
  dataJson,
  llmsTxt,
} from "./agent-files.ts";
import { buildPage } from "./build.ts";
import { fixtureAntibody, fixturePaper } from "./fixtures.ts";

const catalog = createCatalog(content);
const data = dataJson(catalog);
const llms = llmsTxt(catalog);
const markup = /<\/?[a-z][^>]*>/i;

test("data.json lists every record once, in the page's order", () => {
  assert.deepEqual(
    data.records.map((r) => r.id),
    catalog.all.map((r) => r.id),
  );
});

test("data.json carries the evidence the page shows", () => {
  for (const r of catalog.all) {
    const shown = evaluateEvidence(r, catalog);
    const exported = data.records.find((x) => x.id === r.id);
    assert.ok(exported);
    const evidence = "evidence" in exported ? exported.evidence : undefined;
    assert.equal(evidence?.level, shown?.score, r.id);
    assert.equal(evidence?.label, shown?.label, r.id);
  }
});

test("excluded uses stay listed but do not count as evidence", () => {
  const paper = fixturePaper("p-fixture-excluded", 99000001);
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
  const { records } = dataJson(
    createCatalog({
      ...content,
      data: {
        ...content.data,
        papers: [...content.data.papers, paper],
        antibodies: [...content.data.antibodies, antibody],
      },
    }),
  );
  const exported = records.find((r) => r.id === antibody.id);
  assert.ok(exported && "uses" in exported && exported.uses);
  const use = exported.uses[0];
  assert.ok(use && "countsAsEvidence" in use);
  assert.equal(use.countsAsEvidence, false);
  assert.equal(exported.evidence?.reportedUses, 0);
});

test("record text is plain, with no display markup", () => {
  const found = JSON.stringify(data).match(markup) ?? llms.match(markup);
  assert.equal(found, null, `markup left in: ${found?.[0]}`);
});

test("a superscript in a name stays separated from the text before it", () => {
  const paper = fixturePaper("p-fixture-sup", 99000002);
  const { records } = dataJson(
    createCatalog({
      ...content,
      data: {
        ...content.data,
        papers: [
          ...content.data.papers,
          { ...paper, title: "Gene<sup>tm1</sup> mice" },
        ],
      },
    }),
  );
  assert.equal(records.find((r) => r.id === paper.id)?.title, "Gene tm1 mice");
});

test("llms.txt lists every record id once, one record per line", () => {
  for (const { id } of catalog.all) {
    const lines = llms.split("\n").filter((l) => l.includes("`" + id + "`"));
    assert.equal(lines.length, 1, id);
    assert.match(lines[0] ?? "", /^- /, id);
  }
});

test("a title with Markdown characters cannot break its llms.txt link", () => {
  const paper = {
    ...fixturePaper("p-fixture-brackets", 99000003),
    title: "A [bracketed] *starred* title",
    url: "https://directory.test/a (b)",
  };
  const text = llmsTxt(
    createCatalog({
      ...content,
      data: { ...content.data, papers: [...content.data.papers, paper] },
    }),
  );
  assert.ok(
    text.includes(
      "- [A \\[bracketed\\] \\*starred\\* title](https://directory.test/a%20%28b%29)",
    ),
  );
});

test("the page links to both files, and the build writes them", async () => {
  const page = await buildPage();
  const files: Record<string, string> = agentFiles(catalog);
  for (const file of [DATA_FILE, LLMS_FILE]) {
    assert.ok(page.includes(`href="${file}"`), file);
    assert.ok(files[file], file);
  }
  JSON.parse(files[DATA_FILE] ?? "");
});
