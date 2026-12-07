// data.json and llms.txt for AI agents and scripts. Run with `pnpm test`; pnpm test:example
// runs them on examples/content/ too.
import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import type { Paper } from "../src/types.ts";
import { DATA_FILE, LLMS_FILE, agentFiles, dataJson } from "./agent-files.ts";
import { buildSite } from "./build.ts";
import { fixtureAntibody, fixturePaper } from "./fixtures.ts";

const catalog = createCatalog(content);
const files: Record<string, string> = agentFiles(catalog);
const llms = files[LLMS_FILE] ?? "";
const markup = /<\/?[a-z][^>]*>/i;

// The files made from this directory's data plus extra papers.
const withPapers = (...papers: Paper[]): Record<string, string> =>
  agentFiles(
    createCatalog({
      ...content,
      data: { ...content.data, papers: [...content.data.papers, ...papers] },
    }),
  );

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
  const { records } = dataJson(
    createCatalog({
      ...content,
      data: {
        ...content.data,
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
  for (const [name, text] of Object.entries(files))
    assert.equal(text.match(markup), null, name);
});

test("a superscript in a name stays separated from the text before it", () => {
  const paper = {
    ...fixturePaper("p-fixture-sup", 99000002),
    title: "Gene<sup>tm1</sup> mice",
  };
  const data = JSON.parse(withPapers(paper)[DATA_FILE] ?? "") as {
    records: { id: string; title: string }[];
  };
  assert.equal(
    data.records.find((r) => r.id === paper.id)?.title,
    "Gene tm1 mice",
  );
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
  assert.ok(
    withPapers(paper)[LLMS_FILE]?.includes(
      "- [A \\[bracketed\\] \\*starred\\* title](https://directory.test/a%20%28b%29)",
    ),
  );
});

test("the build publishes both files beside the page that links to them", async () => {
  const site = await buildSite();
  for (const file of [DATA_FILE, LLMS_FILE]) {
    assert.ok(site["index.html"]?.includes(`href="${file}"`), file);
    assert.ok(site[file], file);
  }
  JSON.parse(site[DATA_FILE] ?? "");
});
