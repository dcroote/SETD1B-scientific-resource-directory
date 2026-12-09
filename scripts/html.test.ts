import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { comparisonHtml } from "../src/comparison.ts";
import { detailHtml } from "../src/details.ts";
import { eligibleUses, evaluateEvidence } from "../src/evidence.ts";
import {
  Html,
  html,
  joinHtml,
  raw,
  setHtml,
  type HtmlValue,
} from "../src/html.ts";
import { createQuery, searchText } from "../src/search.ts";
import type { DirectoryRow } from "../src/presentation.ts";
import type { Resource, Use } from "../src/types.ts";
import { fixtureAntibody, fixturePaper } from "./fixtures.ts";

test("html escapes interpolated strings and preserves safe markup", () => {
  const value = html`<a title="${`a & "b" <c> 'd'`}">${"<script>"}</a>`;
  assert.ok(value instanceof Html);
  assert.equal(
    value.markup,
    `<a title="a &amp; &quot;b&quot; &lt;c&gt; &#39;d&#39;">&lt;script&gt;</a>`,
  );
});

test("setHtml writes rendered markup directly into an element", () => {
  const target = { innerHTML: "" } as Element;
  setHtml(target, [html`<b>${"A & B"}</b>`, false, null, html`<i>ok</i>`]);
  assert.equal(target.innerHTML, "<b>A &amp; B</b><i>ok</i>");
});

test("html preserves 0, omits false/null/undefined, and flattens nested Html and arrays", () => {
  const show = false;
  const nested: HtmlValue[] = [
    html`<b>${"A & B"}</b>`,
    [" / ", 0, null, undefined, false],
  ];
  const value = html`<div>${0}${show && html`<p>hidden</p>`}${null}${undefined}${nested}</div>`;
  assert.equal(value.markup, "<div>0<b>A &amp; B</b> / 0</div>");
});

test("raw passes trusted markup through without escaping", () => {
  const modelName = raw("<i>Gene</i><sup>tm1</sup>");
  assert.ok(modelName instanceof Html);
  assert.equal(
    html`<span>${modelName}</span>`.markup,
    "<span><i>Gene</i><sup>tm1</sup></span>",
  );
});

test("joinHtml drops empty items, keeps 0, and renders separators safely", () => {
  assert.equal(
    joinHtml(
      ["A & B", "", false, null, undefined, html``, [], 0, html`<i>ok</i>`],
      " · ",
    ).markup,
    "A &amp; B · 0 · <i>ok</i>",
  );
  assert.equal(
    joinHtml(["first", html`<span>second</span>`], html`<br>`).markup,
    "first<br><span>second</span>",
  );
  assert.equal(joinHtml(["x", "y"], " & ").markup, "x &amp; y");
  assert.equal(joinHtml([false, "", null, undefined, html``], ", ").markup, "");
});

test("eligibleUses returns only non-excluded uses and [] when a resource has no uses", () => {
  const baseUse = {
    au: "Fixture A",
    year: 2026,
    jr: "Fixture J",
    app: "WB",
    src: "Fixture",
  };
  const uses: Use[] = [
    { ...baseUse, status: "verified" },
    { ...baseUse, status: "excluded", note: "Not this reagent" },
    { ...baseUse, status: "listed" },
  ];
  const data = structuredClone(content.data);
  data.antibodies.push(
    { ...fixtureAntibody("a-fixture-uses"), uses },
    fixtureAntibody("a-fixture-no-uses"),
  );
  data.papers.push(fixturePaper("p-fixture-no-uses", 99000901));
  const catalog = createCatalog({ ...content, data });

  const withUses = catalog.antibodies.find((r) => r.id === "a-fixture-uses");
  const withoutUses = catalog.antibodies.find(
    (r) => r.id === "a-fixture-no-uses",
  );
  const paper = catalog.papers.find((r) => r.id === "p-fixture-no-uses");
  assert.ok(withUses && withoutUses && paper);

  assert.deepEqual(
    eligibleUses(withUses).map((u) => u.status),
    ["verified", "listed"],
  );
  assert.deepEqual(eligibleUses(withoutUses), []);
  assert.deepEqual(eligibleUses(paper), []);
});

test("detailHtml and comparisonHtml auto-escape URLs, area labels, lang, alias, and host", () => {
  const data = structuredClone(content.data);
  const paperUrl = "https://directory.test/paper?a=1&b=2";
  const antibodyUrl = "https://directory.test/antibody?x=1&y=2";
  data.papers.push({
    ...fixturePaper("p-fixture-esc", 99000902),
    url: paperUrl,
    lang: "French & <German>",
    alias: "OLD&<ALIAS>",
  });
  data.antibodies.push({
    ...fixtureAntibody("a-fixture-esc"),
    url: antibodyUrl,
    host: "Rabbit & <goat>",
  });
  const taxonomy = {
    ...content.taxonomy,
    areas: content.taxonomy.areas.map((a, i) =>
      i === 0 ? { ...a, short: "R&D <area>" } : a,
    ),
  };
  const catalog = createCatalog({ ...content, taxonomy, data });
  const toRow = (r: Resource): DirectoryRow => ({
    ...r,
    evidence: evaluateEvidence(r, catalog),
    searchText: searchText(r, catalog),
  });
  const paper = catalog.papers.find((r) => r.id === "p-fixture-esc");
  const antibody = catalog.antibodies.find((r) => r.id === "a-fixture-esc");
  assert.ok(paper && antibody);
  const paperRow = toRow(paper);
  const antibodyRow = toRow(antibody);

  const detail = detailHtml(paperRow, catalog, createQuery(""), false);
  assert.ok(detail instanceof Html);
  assert.ok(
    detail.markup.includes('href="https://directory.test/paper?a=1&amp;b=2"'),
  );
  assert.ok(detail.markup.includes("R&amp;D &lt;area&gt;"));
  assert.ok(detail.markup.includes("French &amp; &lt;German&gt;"));
  assert.ok(detail.markup.includes("OLD&amp;&lt;ALIAS&gt;"));
  assert.ok(!detail.markup.includes("<area>"));
  assert.ok(!detail.markup.includes("<German>"));
  assert.ok(!detail.markup.includes("<ALIAS>"));

  const comparison = comparisonHtml([paperRow, antibodyRow], catalog);
  assert.ok(comparison instanceof Html);
  assert.ok(
    comparison.markup.includes(
      'href="https://directory.test/paper?a=1&amp;b=2"',
    ),
  );
  assert.ok(
    comparison.markup.includes(
      'href="https://directory.test/antibody?x=1&amp;y=2"',
    ),
  );
  assert.ok(comparison.markup.includes("R&amp;D &lt;area&gt;"));
  assert.ok(comparison.markup.includes("Rabbit &amp; &lt;goat&gt;"));
  assert.ok(!comparison.markup.includes("<area>"));
  assert.ok(!comparison.markup.includes("<goat>"));
  // Empty rows (e.g. Institution when neither item has one) are omitted, while
  // partially empty rows (e.g. PMID on paper vs antibody) substitute "—".
  assert.ok(!comparison.markup.includes(">Institution<"));
  assert.ok(comparison.markup.includes('<th scope="row">PMID</th>'));
  assert.ok(comparison.markup.includes('<td class="">—</td>'));
});
