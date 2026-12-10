import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { element } from "../src/dom.ts";
import type { DirectoryData } from "../src/types.ts";
import { dataJson } from "./agent-files.ts";
import {
  ariaSort,
  facetOption,
  openDirectory,
  openWithEntry,
  rowIds,
  runSearch,
} from "./dom-harness.ts";
import {
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureGap,
  fixtureOrganism,
  fixturePaper,
  fixtureReagent,
  fixtureTool,
  fixtureUse,
  reagentClass,
} from "./fixtures.ts";

const { site } = content;

// Papers, antibodies and other reagents in two species, for tests of tabs and filters.
function addFilterFixtures(data: DirectoryData) {
  data.papers.push(
    fixturePaper("p-fixture-mouse", { pmid: 99000601, species: ["Mouse"] }),
    fixturePaper("p-fixture-human", { pmid: 99000602, species: ["Human"] }),
  );
  data.antibodies.push(
    fixtureAntibody("a-fixture-human", { react: "Human" }),
    fixtureAntibody("a-fixture-mouse", { react: "Mouse" }),
  );
  data.reagents.push(
    fixtureReagent("rg-fixture-human", { species: ["Human"] }),
    fixtureReagent("rg-fixture-mouse", { species: ["Mouse"] }),
  );
}

test("the built page renders every catalog entry and announces the row count", async (t) => {
  const { document, catalog } = await openDirectory(t);
  const ids = rowIds(document);
  assert.deepEqual(ids.sort(), catalog.all.map((r) => r.id).sort());
  assert.equal(
    element(document, "#count").textContent,
    `${ids.length} resources`,
  );
});

test("data.json agrees with what the published page shows for each record", async (t) => {
  const { document, catalog } = await openDirectory(t);
  const data = dataJson(catalog);
  const shown = Array.from(document.querySelectorAll("#rows tr"), (row) => ({
    id: row.querySelector("[data-open]")?.getAttribute("data-open"),
    evidence: row.querySelector(".evcell .ev > span:not([class])")?.textContent,
    apps: Array.from(
      row.querySelectorAll(".evcell .app"),
      (a) => a.textContent,
    ),
  }));
  assert.deepEqual(
    shown.map((row) => row.id).sort(),
    data.records.map((r) => r.id).sort(),
  );
  const byId = new Map(data.records.map((r) => [r.id, r]));
  for (const row of shown) {
    const record = byId.get(row.id ?? "");
    const evidence = record?.evidence;
    assert.equal(row.evidence, evidence?.label, `${row.id} evidence`);
    const apps =
      evidence && "applications" in evidence ? evidence.applications : [];
    assert.deepEqual(
      row.apps.sort(),
      apps
        .filter((a) => a.level === "published" || a.level === "reported")
        .map((a) => a.app)
        .sort(),
      `${row.id} applications`,
    );
  }
  assert.equal(
    new Date(element(document, "#asof", "time").dateTime).toISOString(),
    new Date(data.asOf).toISOString(),
  );
});

test("the published page inlines its assets and restores the saved theme before the stylesheet", async (t) => {
  const { document } = await openDirectory(t, { theme: "dark" });
  assert.equal(
    document.querySelector('script[src], link[rel="stylesheet"][href^="./"]'),
    null,
  );
  const themeScript = element(document, "head script:not([type])", "script");
  const stylesheet = element(document, "head style", "style");
  assert.ok(
    themeScript.compareDocumentPosition(stylesheet) &
      stylesheet.DOCUMENT_POSITION_FOLLOWING,
  );
  assert.equal(document.documentElement.dataset.theme, "dark");
  assert.equal(
    element(document, "#theme").getAttribute("aria-pressed"),
    "true",
  );
});

test("the built page takes its metadata from the site config and its date from the data", async (t) => {
  const { document, catalog, html } = await openDirectory(t);
  assert.doesNotMatch(html, /\{\{\w+\}\}/, "unfilled placeholder");
  assert.equal(document.title, site.title);
  assert.equal(element(document, "h1").textContent, site.title);
  const structured = JSON.parse(
    element(document, 'script[type="application/ld+json"]').textContent,
  ) as { name: string; dateModified: string };
  assert.equal(structured.name, site.title);
  assert.equal(
    new Date(structured.dateModified).toISOString(),
    new Date(catalog.asOf).toISOString(),
  );
});

test("the directory restores a valid saved sort and falls back for an unknown sort", async (t) => {
  const valid = (await openDirectory(t, { sort: { key: "az", dir: "asc" } }))
    .document;
  assert.equal(ariaSort(valid, "az"), "ascending");

  const invalid = (
    await openDirectory(t, { sort: { key: "retired", dir: "asc" } })
  ).document;
  assert.equal(ariaSort(invalid, "year"), "descending");
  const defaults = (await openDirectory(t)).document;
  assert.deepEqual(rowIds(invalid), rowIds(defaults));
});

test("an uncited organism renders in the table and opens its detail drawer", (t) => {
  const { document, catalog } = openWithEntry(t, (data) =>
    data.organisms.push(
      fixtureOrganism("o-test-uncited", { name: "Uncited organism fixture" }),
    ),
  );
  const organism = catalog.byId.get("o-test-uncited");
  assert.ok(organism);
  assert.equal(organism.refs.length, 0);
  const button = element(
    document,
    '#rows [data-open="o-test-uncited"]',
    "button",
  );
  button.click();
  assert.equal(element(document, "#drawer", "dialog").open, true);
  assert.equal(element(document, "#d-title").textContent, button.textContent);
  const fields = Array.from(
    document.querySelectorAll("#drawer dt"),
    (dt) => dt.textContent,
  );
  assert.ok(fields.includes("What it is"));
  assert.ok(!fields.includes("Senior authors"));
});

test("a dataset opens its primary resource and lists its supporting files", (t) => {
  const file = {
    label: "Counts & metadata",
    url: "https://directory.test/files?table=counts&release=1",
  };
  const dataset = fixtureDataset("d-test-links", { links: [file] });
  const { document } = openWithEntry(t, (data) => data.datasets.push(dataset));
  element(document, `#rows [data-open="${dataset.id}"]`, "button").click();
  assert.equal(element(document, "#drawer .getit a", "a").href, dataset.url);
  const link = element(document, "#drawer .facts a", "a");
  assert.equal(link.textContent, file.label);
  assert.equal(link.href, file.url);
});

test("a newly curated dataset participates in the All and Datasets species filters", async (t) => {
  const id = "d-test-species";
  const species = "FixtureSpecies";
  assert.equal(
    (await openDirectory(t)).document.querySelector(
      `input[data-key="sp"][value="${species}"]`,
    ),
    null,
  );
  const { document } = openWithEntry(t, (data) =>
    data.datasets.push(
      fixtureDataset(id, {
        name: "Dataset with a new species",
        species: [species],
      }),
    ),
  );
  const option = () => facetOption(document, "sp", species);
  assert.equal(element(document, "#fs-sp").hidden, false);
  option().click();
  assert.deepEqual(rowIds(document), [id]);

  element(document, "#tab-dataset").click();
  assert.equal(element(document, "#fs-sp").hidden, false);
  assert.equal(option().checked, true, "Datasets retains the selection");
  assert.deepEqual(rowIds(document), [id]);
  element(document, "#clear").click();
  assert.equal(
    option().checked,
    false,
    "Datasets offers the unselected species",
  );
  option().click();
  assert.deepEqual(rowIds(document), [id]);
});

test("each resource appears on the tab for its catalog type", (t) => {
  // A cell line, an organism and each kind of tool, so every tab has a row to check.
  const { document, catalog } = openWithEntry(t, (data) => {
    data.cellLines.push(fixtureCellLine("c-test-cells"));
    data.organisms.push(fixtureOrganism("o-test-mice"));
    data.tools.push(
      fixtureTool("t-test-database", { kind: "database" }),
      fixtureTool("t-test-software", { kind: "software" }),
    );
  });
  const typesByTab = {
    paper: ["paper"],
    "cell-line": ["cell-line"],
    organism: ["organism"],
    dataset: ["dataset"],
    reagents: ["reagent", "antibody"],
    tool: ["tool"],
    patient: ["patient"],
    gap: ["gap"],
  };
  for (const [tab, types] of Object.entries(typesByTab)) {
    element(document, "#tab-" + tab).click();
    const expected = catalog.all
      .filter((r) => types.includes(r.type))
      .map((r) => r.id);
    assert.deepEqual(rowIds(document).sort(), expected.sort(), tab);
  }
});

test("a tab card predicts its row count when switching clears a filter", (t) => {
  const { document, catalog } = openWithEntry(t, addFilterFixtures);
  const antibodies = catalog.all.filter((r) => r.type === "antibody");
  const papers = catalog.all.filter((r) => r.type === "paper");
  element(document, "#tab-reagents").click();
  facetOption(document, "rtype", "antibody").click();
  assert.equal(rowIds(document).length, antibodies.length);

  const papersTab = element(document, "#tab-paper");
  const advertised = Number(element(papersTab, ".n").textContent);
  papersTab.click();
  const ids = rowIds(document);
  assert.equal(ids.length, papers.length);
  assert.equal(advertised, ids.length);
});

test("switching tabs keeps a shared species filter and drops only the reagent filter", (t) => {
  const { document, catalog } = openWithEntry(t, addFilterFixtures);
  element(document, "#tab-reagents").click();
  facetOption(document, "rtype", "antibody").click();
  facetOption(document, "sp", "Mouse").click();

  const papers = element(document, "#tab-paper");
  const advertised = Number(element(papers, ".n").textContent);
  papers.click();
  assert.equal(facetOption(document, "sp", "Mouse").checked, true);
  const expected = catalog.all
    .filter((r) => r.type === "paper" && r.species.includes("Mouse"))
    .map((paper) => paper.id);
  assert.ok(expected.includes("p-fixture-mouse"));
  assert.deepEqual(rowIds(document).sort(), expected.sort());
  assert.equal(advertised, expected.length);

  element(document, "#tab-reagents").click();
  assert.equal(facetOption(document, "rtype", "antibody").checked, false);
});

test("facet options count other filters and combine selections within their own group", (t) => {
  const { document, catalog } = openWithEntry(t, addFilterFixtures);
  element(document, "#tab-reagents").click();
  facetOption(document, "sp", "Human").click();
  facetOption(document, "rtype", "antibody").click();

  const humanOfClass = catalog.all.filter(
    (r) =>
      r.type === "reagent" &&
      r.rclass === reagentClass &&
      r.species.includes("Human"),
  );
  assert.ok(humanOfClass.some((r) => r.id === "rg-fixture-human"));
  const option = facetOption(document, "rtype", reagentClass);
  const label = option.closest("label");
  assert.ok(label);
  assert.equal(Number(element(label, ".n").textContent), humanOfClass.length);
  option.click();
  const expected = [
    ...catalog.all.filter(
      (r) => r.type === "antibody" && r.species.includes("Human"),
    ),
    ...humanOfClass,
  ];
  assert.deepEqual(rowIds(document).sort(), expected.map((r) => r.id).sort());
});

test("keyboard tab navigation retains the search when a filter is cleared", async (t) => {
  const { document, window, catalog } = openWithEntry(t, addFilterFixtures);
  const query = element(document, "#q", "input");
  const paper = catalog.byId.get("p-fixture-mouse");
  assert.ok(paper?.type === "paper" && paper.pmid !== undefined);
  await runSearch(document, String(paper.pmid));

  element(document, "#tab-paper").click();
  const expected = rowIds(document);
  assert.ok(expected.includes(paper.id));
  assert.ok(
    expected.length < catalog.all.filter((r) => r.type === "paper").length,
  );
  element(document, "#tab-reagents").click();
  facetOption(document, "rtype", "antibody").click();
  assert.equal(
    Number(element(document, "#tab-paper .n").textContent),
    expected.length,
  );
  element(document, "#tab-reagents").dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Home", bubbles: true }),
  );
  element(document, "#tab-all").dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
  );
  assert.equal(document.activeElement?.id, "tab-paper");
  assert.equal(query.value, String(paper.pmid));
  assert.deepEqual(rowIds(document), expected);
});

test("resources citing the same publication by PMID and DOI link to each other", (t) => {
  const { document } = openWithEntry(t, (data) => {
    const doi = "10.5555/fixture-both" as const;
    const paper = fixturePaper("p-fixture-both", { pmid: 99000701, doi });
    data.papers.push(paper);
    data.datasets.push(
      fixtureDataset("d-test-pmid", { refs: [paper.pmid] }),
      fixtureDataset("d-test-doi", { refs: [doi] }),
    );
  });
  for (const [from, to] of [
    ["d-test-pmid", "d-test-doi"],
    ["d-test-doi", "d-test-pmid"],
  ]) {
    element(document, `#rows [data-open="${from}"]`).click();
    const section = [...document.querySelectorAll("#d-body .related")].find(
      (el) =>
        el.querySelector("h3")?.textContent === "Linked by the same paper",
    );
    assert.ok(
      section?.querySelector(`[data-open="${to}"]`),
      `${from} links to ${to}`,
    );
    element(document, "#d-close").click();
  }
});

test("application evidence agrees across the table, details and a mixed comparison", (t) => {
  const id = "a-review-fixture";
  const paperId = "p-fixture-compared";
  const { document } = openWithEntry(t, (data) => {
    data.papers.push(fixturePaper(paperId));
    data.antibodies.push(
      fixtureAntibody(id, {
        apps: "IHC IP IF ELISA",
        uses: [
          fixtureUse({ status: "verified", app: "WB ChIP-seq" }),
          fixtureUse({ status: "verified", app: "WB" }),
          fixtureUse({ status: "listed", app: "WB IF" }),
          fixtureUse({
            status: "excluded",
            app: "IP",
            note: "Excluded citation",
          }),
        ],
      }),
    );
  });
  const button = element(document, `#rows [data-open="${id}"]`);
  const tableRow = button.closest("tr");
  assert.ok(tableRow);
  const badges = (root: ParentNode) =>
    Array.from(root.querySelectorAll(".apps .app"), (b) => [
      b.textContent,
      b.classList.contains("ok"),
    ]);
  const expected = [
    ["WB", true],
    ["ChIP", true],
    ["IF", false],
  ];
  assert.deepEqual(badges(tableRow), expected);
  button.click();
  assert.deepEqual(badges(element(document, "#drawer")), expected);
  element(document, "#d-close").click();
  element(document, `#rows [data-pick="${id}"]`).click();
  element(document, `#rows [data-pick="${paperId}"]`).click();
  element(document, "#tray-go").click();
  const rows = [...document.querySelectorAll(".cmp tbody tr")];
  for (const [app, text, cls] of [
    ["WB", "✓ Published (2)", "yes"],
    ["ChIP", "✓ Published (1)", "yes"],
    ["IF", "Reported", "mid"],
    ["IHC", "Vendor-listed", "no"],
    ["IP", "Vendor-listed", "no"],
    ["ELISA", "Vendor-listed", "no"],
  ]) {
    const row = rows.find((r) => r.querySelector("th")?.textContent === app);
    assert.ok(row);
    assert.deepEqual(
      [...row.querySelectorAll("td")].map((td) => [
        td.textContent,
        td.className,
      ]),
      [
        [text, cls],
        ["—", ""],
      ],
      app,
    );
  }
});

test("each gene-specific field on the page names the configured gene", (t) => {
  const gene = site.gene;
  const { document } = openWithEntry(t, (data) =>
    data.antibodies.push(
      fixtureAntibody("a-fixture-unused"),
      fixtureAntibody("a-fixture-ko", {
        uses: [fixtureUse({ status: "verified", ko: true })],
      }),
      fixtureAntibody("a-fixture-target", { target: "Fixture mark" }),
    ),
  );
  const text = (selector: string) => element(document, selector).textContent;
  assert.ok(
    text("caption").trimStart().startsWith(`${gene} resources`),
    text("caption"),
  );
  const noscriptLink = element(document, "noscript a", "a");
  assert.equal(noscriptLink.textContent, `${gene} on PubMed`);
  assert.equal(noscriptLink.href, site.pubmedUrl);
  assert.equal(element(document, "#uncurated").innerHTML, site.scopeNote);

  const row = (id: string) => {
    const button = element(document, `#rows [data-open="${id}"]`, "button");
    const tr = button.closest("tr");
    assert.ok(tr);
    return { button, text: tr.textContent };
  };
  assert.ok(
    row("a-fixture-unused").button.textContent.includes(`anti-${gene}`),
  );
  assert.ok(row("a-fixture-target").text.includes(site.targetAntibodyLabel));
  assert.ok(
    row("a-fixture-target").button.textContent.includes("anti-Fixture mark"),
  );

  const drawer = (id: string) => {
    row(id).button.click();
    const body = element(document, "#drawer");
    const html = body.innerHTML;
    element(document, "#d-close").click();
    return html;
  };
  assert.ok(drawer("a-fixture-unused").includes(`full-text ${gene} papers`));
  assert.ok(drawer("a-fixture-ko").includes(`loss of ${gene}`));
});

test("an antibody's RRID links to its Antibody Registry record", (t) => {
  const id = "a-fixture-rrid";
  const { document } = openWithEntry(t, (data) =>
    data.antibodies.push(fixtureAntibody(id, { rrid: "AB_0000000" })),
  );
  element(document, `#rows [data-open="${id}"]`, "button").click();
  const link = element(document, '#drawer a[href*="antibodyregistry"]', "a");
  assert.equal(link.href, "https://www.antibodyregistry.org/AB_0000000");
  assert.equal(link.textContent, "RRID:AB_0000000");
});

test("search highlights matches across antibody, model, paper and gap rows without unescaped markup", async (t) => {
  const { document } = openWithEntry(t, (data) => {
    const hlPaper = fixturePaper("p-fixture-hl", {
      pmid: 99000911,
      authors: ["Fixture A", "Luminary B"],
      lang: "LuminaryLang",
    });
    data.antibodies.push(
      fixtureAntibody("a-fixture-hl-target", {
        name: "Luminary-01",
        brand: "Luminary Bio",
        target: "LuminaryMark",
        apps: "WB LuminaryAssay",
        usedIn: "Luminary cohort",
      }),
      fixtureAntibody("a-fixture-hl-host", {
        react: "Human, LuminaryMouse",
        host: "Luminary & <goat>",
      }),
    );
    const fallbackPaper = fixturePaper("p-fixture-hl-fallback", {
      pmid: 99000912,
      au: "Luminary Consortium",
      authors: [],
    });
    data.cellLines.push(
      fixtureCellLine("c-fixture-hl", {
        name: "<i>Fixture</i> line",
        what: "Luminary cortical organoid",
        refs: [hlPaper.pmid],
      }),
      fixtureCellLine("c-fixture-hl-au-fallback", {
        name: "<i>Fallback</i> line",
        what: "Cortical line",
        refs: [fallbackPaper.pmid],
      }),
    );
    data.papers.push(hlPaper, fallbackPaper);
    data.gaps.push(
      fixtureGap("g-fixture-hl", {
        name: "Fixture gap",
        what: "Missing Luminary baseline",
      }),
    );
  });

  await runSearch(document, "luminary");

  const cellHtml = (id: string, selector: string) => {
    const tr = element(document, `#rows [data-open="${id}"]`).closest("tr");
    assert.ok(tr);
    return element(tr, selector).innerHTML;
  };

  assert.equal(
    cellHtml("a-fixture-hl-target", ".ttl"),
    '<mark>Luminary</mark> Bio anti-<mark>Luminary</mark>Mark <span class="mono"><mark>Luminary</mark>-01</span>',
  );
  const targetMeta = cellHtml("a-fixture-hl-target", ".meta");
  assert.ok(targetMeta.includes("vendor-listed WB <mark>Luminary</mark>Assay"));
  assert.ok(targetMeta.includes("used in <mark>Luminary</mark> cohort"));

  const hostMeta = cellHtml("a-fixture-hl-host", ".meta");
  assert.ok(hostMeta.includes("<mark>Luminary</mark> &amp; &lt;goat&gt;"));
  assert.ok(hostMeta.includes("reacts with Human, <mark>Luminary</mark>Mouse"));
  assert.ok(!hostMeta.includes("<goat>"));

  assert.equal(
    cellHtml("c-fixture-hl", ".meta"),
    "<mark>Luminary</mark> cortical organoid · described in Fixture 2026 · author match: <mark>Luminary</mark> B",
  );
  assert.equal(
    cellHtml("c-fixture-hl-au-fallback", ".meta"),
    "Cortical line · described in Luminary 2026 · author match: <mark>Luminary</mark> Consortium",
  );
  assert.ok(
    cellHtml("p-fixture-hl", ".meta").includes("in <mark>Luminary</mark>Lang"),
  );
  assert.ok(
    cellHtml("p-fixture-hl-fallback", ".meta").startsWith(
      "<mark>Luminary</mark> Consortium · ",
    ),
  );
  assert.equal(
    cellHtml("g-fixture-hl", ".meta"),
    "Missing <mark>Luminary</mark> baseline",
  );
});
