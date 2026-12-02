import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { JSDOM } from "jsdom";
import { buildPage, renderTemplate } from "./build.ts";
import { site, themeStorageKey } from "../content/config.ts";
import { createDirectoryData } from "../content/data/index.ts";
import { AREAS } from "../content/taxonomy.ts";
import { createCatalog } from "../src/catalog.ts";
import { startDirectory } from "../src/app.ts";
import { element } from "../src/dom.ts";
import type { DirectoryData } from "../src/types.ts";

const builtPage = await buildPage();
const template = await renderTemplate();
const area = AREAS[0].id;
const publishedCatalog = createCatalog(createDirectoryData());

interface SavedPreferences {
  sort?: unknown;
  theme?: "light" | "dark";
}
function openPage(
  t: TestContext,
  html: string,
  { sort, theme }: SavedPreferences = {},
) {
  const errors: string[] = [];
  const dom = new JSDOM(html, {
    url: "https://directory.test/",
    runScripts: "dangerously",
    beforeParse(window) {
      if (theme) window.localStorage.setItem(themeStorageKey, theme);
      if (sort !== undefined)
        window.localStorage.setItem("hub-state", JSON.stringify({ sort }));
      window.matchMedia = (media) =>
        Object.assign(new window.EventTarget(), {
          media,
          matches: false,
          onchange: null,
          addListener() {},
          removeListener() {},
        });
      window.addEventListener("error", (event) => errors.push(event.message));
    },
  });
  t.after(() => {
    dom.window.close();
    assert.deepEqual(errors, [], "uncaught page errors");
  });
  return dom.window.document;
}

function openDirectory(t: TestContext, prefs?: SavedPreferences) {
  return {
    document: openPage(t, builtPage, prefs),
    catalog: publishedCatalog,
  };
}

function openWithEntry(
  t: TestContext,
  addEntry: (data: DirectoryData) => void,
) {
  const data = createDirectoryData();
  addEntry(data);
  const catalog = createCatalog(data);
  const document = openPage(t, template);
  startDirectory(catalog, document);
  return { document, catalog };
}

function rowIds(document: Document) {
  return Array.from(
    document.querySelectorAll("#rows [data-open]"),
    (button) => {
      const id = button.getAttribute("data-open");
      assert.ok(id);
      return id;
    },
  );
}

test("the built page renders every catalog entry and announces the row count", (t) => {
  const { document, catalog } = openDirectory(t);
  const ids = rowIds(document);
  assert.deepEqual(ids.sort(), Array.from(catalog.all, (r) => r.id).sort());
  assert.equal(
    element(document, "#count").textContent,
    `${ids.length} resources`,
  );
});

test("the published page inlines its assets and restores the saved theme before the stylesheet", (t) => {
  const { document } = openDirectory(t, { theme: "dark" });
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

test("the built page takes its metadata from the site config and its date from the data", (t) => {
  const { document, catalog } = openDirectory(t);
  assert.doesNotMatch(builtPage, /\{\{\w+\}\}/, "unfilled placeholder");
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

test("the directory restores a valid saved sort and falls back for an unknown sort", (t) => {
  const header = (document: Document, key: string) =>
    element(document, `th[data-sort="${key}"]`).getAttribute("aria-sort");
  const valid = openDirectory(t, { sort: { key: "az", dir: "asc" } }).document;
  assert.equal(header(valid, "az"), "ascending");

  const invalid = openDirectory(t, {
    sort: { key: "retired", dir: "asc" },
  }).document;
  assert.equal(header(invalid, "year"), "descending");
  const defaults = openDirectory(t).document;
  assert.deepEqual(rowIds(invalid), rowIds(defaults));
});

test("an uncited model renders in the table and opens its detail drawer", (t) => {
  const { document, catalog } = openWithEntry(t, (data) =>
    data.models.push({
      plain: "Uncited model fixture",
      col: "mouse",
      where: "Fixture repository",
      id: "m-test-uncited",
      type: "model",
      name: "Uncited model fixture",
      what: "Model without a linked publication",
      organism: "Mouse",
      areas: [area],
      access: "open",
      url: "https://directory.test/model",
    }),
  );
  const model = catalog.models.find((r) => r.id === "m-test-uncited");
  assert.ok(model);
  assert.ok(Array.isArray(model.refs), "the catalog supplies a refs array");
  assert.equal(model.refs.length, 0);
  const button = element(
    document,
    '#rows [data-open="m-test-uncited"]',
    "button",
  );
  button.click();
  assert.equal(element(document, "#drawer").hidden, false);
  assert.equal(element(document, "#d-title").textContent, button.textContent);
  const fields = Array.from(
    document.querySelectorAll("#drawer dt"),
    (dt) => dt.textContent,
  );
  assert.ok(fields.includes("Organism"));
  assert.ok(!fields.includes("Senior authors"));
});

test("a newly curated dataset participates in the All and Datasets species filters", (t) => {
  const id = "d-test-species";
  const species = "FixtureSpecies";
  const optionId = "f-sp-" + species;
  assert.equal(openDirectory(t).document.getElementById(optionId), null);
  const { document } = openWithEntry(t, (data) =>
    data.datasets.push({
      what: "Dataset fixture",
      col: "data",
      where: "Fixture repository",
      url: "https://directory.test/dataset",
      id,
      type: "dataset",
      name: "Dataset with a new species",
      areas: [area],
      species: [species],
      access: "open",
    }),
  );
  const option = () => element(document, "#" + optionId, "input");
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
  // A curator can reclassify a tool while its earlier subclass is still present.
  const { document, catalog } = openWithEntry(t, (data) =>
    data.references.push({
      what: "Reference fixture",
      col: "data",
      where: "Fixture registry",
      url: "https://directory.test/reference",
      id: "r-test-reclassified",
      type: "reference",
      rclass: "tool",
      name: "Reclassified tool fixture",
      areas: [area],
      species: ["Human"],
      access: "open",
    }),
  );
  const typesByTab = {
    paper: ["paper"],
    model: ["model"],
    dataset: ["dataset"],
    reagents: ["reagent", "antibody"],
    refs: ["reference"],
    tool: ["tool"],
    service: ["service"],
    gap: ["gap"],
  };
  for (const [tab, types] of Object.entries(typesByTab)) {
    element(document, "#tab-" + tab).click();
    const expected = Array.from(catalog.all)
      .filter((r) => types.includes(r.type))
      .map((r) => r.id);
    assert.deepEqual(rowIds(document).sort(), expected.sort(), tab);
  }
});

test("a tab card predicts its row count when switching clears a filter", (t) => {
  const { document, catalog } = openDirectory(t);
  element(document, "#tab-reagents").click();
  element(document, "#f-rtype-antibody", "input").click();
  assert.equal(rowIds(document).length, catalog.antibodies.length);

  const papers = element(document, "#tab-paper");
  const advertised = Number(element(papers, ".n").textContent);
  papers.click();
  const ids = rowIds(document);
  assert.equal(ids.length, catalog.papers.length);
  assert.equal(advertised, ids.length);
});

test("switching tabs keeps a shared species filter and drops only the reagent filter", (t) => {
  const { document, catalog } = openDirectory(t);
  element(document, "#tab-reagents").click();
  element(document, "#f-rtype-antibody", "input").click();
  element(document, "#f-sp-Mouse", "input").click();

  const papers = element(document, "#tab-paper");
  const advertised = Number(element(papers, ".n").textContent);
  papers.click();
  assert.equal(element(document, "#f-sp-Mouse", "input").checked, true);
  const expected = Array.from(catalog.papers)
    .filter((paper) => paper.species.includes("Mouse"))
    .map((paper) => paper.id);
  assert.deepEqual(rowIds(document).sort(), expected.sort());
  assert.equal(advertised, expected.length);

  element(document, "#tab-reagents").click();
  assert.equal(element(document, "#f-rtype-antibody", "input").checked, false);
});

test("facet options count other filters and combine selections within their own group", (t) => {
  const { document, catalog } = openDirectory(t);
  element(document, "#tab-reagents").click();
  element(document, "#f-sp-Human", "input").click();
  element(document, "#f-rtype-antibody", "input").click();

  const expression = element(document, "#f-rtype-expr", "input");
  const humanConstructs = catalog.reagents.filter(
    (r) => r.rclass === "expr" && r.species.includes("Human"),
  );
  assert.equal(
    Number(element(document, 'label[for="f-rtype-expr"] .n').textContent),
    humanConstructs.length,
  );
  expression.click();
  const expected = [
    ...catalog.antibodies.filter((r) => r.species.includes("Human")),
    ...humanConstructs,
  ];
  assert.deepEqual(rowIds(document).sort(), expected.map((r) => r.id).sort());
});

test("keyboard tab navigation retains the search when a filter is cleared", async (t) => {
  const { document, catalog } = openDirectory(t);
  const window = document.defaultView;
  const query = element(document, "#q", "input");
  const paper = catalog.papers.find((r) => r.pmid);
  assert.ok(paper?.pmid);
  assert.ok(window);
  const searched = new Promise<void>((resolve) => {
    const observer = new window.MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(element(document, "#rows"), { childList: true });
  });
  query.value = String(paper.pmid);
  query.dispatchEvent(new window.Event("input", { bubbles: true }));
  await searched;

  element(document, "#tab-paper").click();
  const expected = rowIds(document);
  assert.ok(expected.includes(paper.id));
  assert.ok(expected.length < catalog.papers.length);
  element(document, "#tab-reagents").click();
  element(document, "#f-rtype-antibody", "input").click();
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
    const paper = data.papers.find((p) => p.pmid !== null && p.doi);
    const dataset = data.datasets[0];
    assert.ok(dataset && paper?.pmid && paper.doi);
    data.datasets.push(
      { ...dataset, id: "d-test-pmid", refs: [paper.pmid] },
      { ...dataset, id: "d-test-doi", refs: [paper.doi] },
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
  const { document, catalog } = openWithEntry(t, (data) => {
    const antibody = data.antibodies[0];
    assert.ok(antibody);
    const use = {
      au: "Test A",
      year: 2026,
      jr: "Test journal",
      src: "Fixture",
    };
    data.antibodies.push({
      ...antibody,
      id,
      apps: "IHC IP IF ELISA",
      citedApps: "IHC IP",
      uses: [
        { ...use, status: "verified", app: "WB ChIP-seq" },
        { ...use, status: "verified", app: "WB" },
        { ...use, status: "listed", app: "WB IF" },
        { ...use, status: "verified", app: "IP", flag: "Flagged citation" },
      ],
    });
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
  const paper = catalog.papers[0];
  assert.ok(paper);
  element(document, `#rows [data-pick="${id}"]`).click();
  element(document, `#rows [data-pick="${paper.id}"]`).click();
  element(document, "#tray-go").click();
  const rows = [...document.querySelectorAll(".cmp tbody tr")];
  for (const [app, text, cls] of [
    ["WB", "✓ Published (2)", "yes"],
    ["ChIP", "✓ Published (1)", "yes"],
    ["IF", "Reported", "mid"],
    ["IHC", "Cited", "mid"],
    ["IP", "Cited", "mid"],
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
