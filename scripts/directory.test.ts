import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { JSDOM } from "jsdom";
import { buildPage, buildSite, renderTemplate } from "./build.ts";
import { DATA_FILE } from "./agent-files.ts";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { startDirectory } from "../src/app.ts";
import { element } from "../src/dom.ts";
import { STATE_KEY, THEME_KEY } from "../src/storage.ts";
import type { DirectoryData } from "../src/types.ts";
import {
  area,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
  fixtureReagent,
  fixtureTool,
  reagentClass,
} from "./fixtures.ts";

const builtPage = await buildPage();
const template = await renderTemplate();
const { site } = content;
const publishedCatalog = createCatalog(content);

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
      if (theme) window.localStorage.setItem(THEME_KEY, theme);
      if (sort !== undefined)
        window.localStorage.setItem(STATE_KEY, JSON.stringify({ sort }));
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
  const data = structuredClone(content.data);
  addEntry(data);
  const catalog = createCatalog({ ...content, data });
  const document = openPage(t, template);
  startDirectory(catalog, document);
  return { document, catalog };
}

// Papers, antibodies and other reagents in two species, for tests of tabs and filters.
function addFilterFixtures(data: DirectoryData) {
  data.papers.push(
    fixturePaper("p-fixture-mouse", 99000601, ["Mouse"]),
    fixturePaper("p-fixture-human", 99000602, ["Human"]),
  );
  data.antibodies.push(
    fixtureAntibody("a-fixture-human", "Human"),
    fixtureAntibody("a-fixture-mouse", "Mouse"),
  );
  data.reagents.push(
    fixtureReagent("rg-fixture-human", ["Human"]),
    fixtureReagent("rg-fixture-mouse", ["Mouse"]),
  );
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

const facetOption = (document: Document, key: string, value: string) =>
  element(document, `input[data-key="${key}"][value="${value}"]`, "input");

test("the built page renders every catalog entry and announces the row count", (t) => {
  const { document, catalog } = openDirectory(t);
  const ids = rowIds(document);
  assert.deepEqual(ids.sort(), Array.from(catalog.all, (r) => r.id).sort());
  assert.equal(
    element(document, "#count").textContent,
    `${ids.length} resources`,
  );
});

test("data.json agrees with what the published page shows for each record", async (t) => {
  const site = await buildSite();
  const document = openPage(t, site["index.html"] ?? "");
  const data = JSON.parse(site[DATA_FILE] ?? "") as {
    asOf: string;
    records: {
      id: string;
      evidence?: {
        label: string;
        applications?: { app: string; level: string }[];
      };
    }[];
  };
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
    const { evidence } = byId.get(row.id ?? "") ?? {};
    assert.equal(row.evidence, evidence?.label, `${row.id} evidence`);
    assert.deepEqual(
      row.apps.sort(),
      (evidence?.applications ?? [])
        .filter((a) => a.level === "published" || a.level === "reported")
        .map((a) => a.app)
        .sort(),
      `${row.id} applications`,
    );
  }
  assert.equal(
    element(document, "#asof", "time").dateTime,
    new Date(data.asOf).toISOString(),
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

test("an uncited organism renders in the table and opens its detail drawer", (t) => {
  const { document, catalog } = openWithEntry(t, (data) =>
    data.organisms.push(
      fixtureOrganism("o-test-uncited", "Uncited organism fixture"),
    ),
  );
  const organism = catalog.organisms.find((r) => r.id === "o-test-uncited");
  assert.ok(organism);
  assert.ok(Array.isArray(organism.refs), "the catalog supplies a refs array");
  assert.equal(organism.refs.length, 0);
  const button = element(
    document,
    '#rows [data-open="o-test-uncited"]',
    "button",
  );
  button.click();
  assert.equal(element(document, "#drawer").hidden, false);
  assert.equal(element(document, "#d-title").textContent, button.textContent);
  const fields = Array.from(
    document.querySelectorAll("#drawer dt"),
    (dt) => dt.textContent,
  );
  assert.ok(fields.includes("What it is"));
  assert.ok(!fields.includes("Senior authors"));
});

test("a dataset opens its primary resource and lists its supporting files", (t) => {
  const dataset = fixtureDataset("d-test-links");
  const file = {
    label: "Counts & metadata",
    url: "https://directory.test/files?table=counts&release=1",
  };
  const { document } = openWithEntry(t, (data) =>
    data.datasets.push({ ...dataset, links: [file] }),
  );
  element(document, `#rows [data-open="${dataset.id}"]`, "button").click();
  assert.equal(element(document, "#drawer .getit a", "a").href, dataset.url);
  const link = element(document, "#drawer .facts a", "a");
  assert.equal(link.textContent, file.label);
  assert.equal(link.href, file.url);
});

test("a newly curated dataset participates in the All and Datasets species filters", (t) => {
  const id = "d-test-species";
  const species = "FixtureSpecies";
  assert.equal(
    openDirectory(t).document.querySelector(
      `input[data-key="sp"][value="${species}"]`,
    ),
    null,
  );
  const { document } = openWithEntry(t, (data) =>
    data.datasets.push({
      what: "Dataset fixture",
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
    data.cellLines.push(fixtureCellLine("c-test-cells", "Fixture cells"));
    data.organisms.push(fixtureOrganism("o-test-mice", "Fixture mice"));
    data.tools.push(
      fixtureTool("t-test-database", "database"),
      fixtureTool("t-test-software", "software"),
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
  element(document, "#tab-reagents").click();
  facetOption(document, "rtype", "antibody").click();
  assert.equal(rowIds(document).length, catalog.antibodies.length);

  const papers = element(document, "#tab-paper");
  const advertised = Number(element(papers, ".n").textContent);
  papers.click();
  const ids = rowIds(document);
  assert.equal(ids.length, catalog.papers.length);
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
  const expected = Array.from(catalog.papers)
    .filter((paper) => paper.species.includes("Mouse"))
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

  const humanOfClass = catalog.reagents.filter(
    (r) => r.rclass === reagentClass && r.species.includes("Human"),
  );
  assert.ok(humanOfClass.some((r) => r.id === "rg-fixture-human"));
  const option = facetOption(document, "rtype", reagentClass);
  const label = option.closest("label");
  assert.ok(label);
  assert.equal(Number(element(label, ".n").textContent), humanOfClass.length);
  option.click();
  const expected = [
    ...catalog.antibodies.filter((r) => r.species.includes("Human")),
    ...humanOfClass,
  ];
  assert.deepEqual(rowIds(document).sort(), expected.map((r) => r.id).sort());
});

async function runSearch(document: Document, value: string) {
  const window = document.defaultView;
  assert.ok(window);
  const query = element(document, "#q", "input");
  const searched = new Promise<void>((resolve) => {
    const observer = new window.MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(element(document, "#rows"), { childList: true });
  });
  query.value = value;
  query.dispatchEvent(new window.Event("input", { bubbles: true }));
  await searched;
}

test("keyboard tab navigation retains the search when a filter is cleared", async (t) => {
  const { document, catalog } = openWithEntry(t, addFilterFixtures);
  const window = document.defaultView;
  const query = element(document, "#q", "input");
  const paper = catalog.papers.find((r) => r.id === "p-fixture-mouse");
  assert.ok(paper?.pmid);
  assert.ok(window);
  await runSearch(document, String(paper.pmid));

  element(document, "#tab-paper").click();
  const expected = rowIds(document);
  assert.ok(expected.includes(paper.id));
  assert.ok(expected.length < catalog.papers.length);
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
    const paper = {
      ...fixturePaper("p-fixture-both", 99000701),
      doi: "10.5555/fixture-both",
    } as const;
    data.papers.push(paper);
    data.datasets.push(
      { ...fixtureDataset("d-test-pmid"), refs: [paper.pmid] },
      { ...fixtureDataset("d-test-doi"), refs: [paper.doi] },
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
    data.papers.push(fixturePaper(paperId, 99000801));
    const use = {
      au: "Test A",
      year: 2026,
      jr: "Test journal",
      src: "Fixture",
    };
    data.antibodies.push({
      ...fixtureAntibody(id),
      apps: "IHC IP IF ELISA",
      uses: [
        { ...use, status: "verified", app: "WB ChIP-seq" },
        { ...use, status: "verified", app: "WB" },
        { ...use, status: "listed", app: "WB IF" },
        { ...use, status: "excluded", app: "IP", note: "Excluded citation" },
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
      {
        ...fixtureAntibody("a-fixture-ko"),
        uses: [
          {
            status: "verified",
            au: "Fixture A",
            year: 2026,
            jr: "Fixture journal",
            app: "WB",
            ko: true,
            src: "Fixture",
          },
        ],
      },
      { ...fixtureAntibody("a-fixture-target"), target: "Fixture mark" },
    ),
  );
  const text = (selector: string) => element(document, selector).textContent;
  assert.match(text("caption"), new RegExp(`^\\s*${gene} resources`));
  const noscript = text("noscript");
  assert.ok(noscript.includes(`>${gene} on PubMed<`), noscript);
  assert.ok(noscript.includes(`href="${site.pubmedUrl}"`), noscript);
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
    data.antibodies.push({ ...fixtureAntibody(id), rrid: "AB_0000000" }),
  );
  element(document, `#rows [data-open="${id}"]`, "button").click();
  const link = element(document, '#drawer a[href*="antibodyregistry"]', "a");
  assert.equal(link.href, "https://www.antibodyregistry.org/AB_0000000");
  assert.equal(link.textContent, "RRID:AB_0000000");
});

test("search highlights matches across antibody, model, paper and gap rows without unescaped markup", async (t) => {
  const { document } = openWithEntry(t, (data) => {
    data.antibodies.push(
      {
        ...fixtureAntibody("a-fixture-hl-target"),
        name: "Luminary-01",
        brand: "Luminary Bio",
        target: "LuminaryMark",
        apps: "WB LuminaryAssay",
        usedIn: "Luminary cohort",
      },
      {
        ...fixtureAntibody("a-fixture-hl-host", "Human, LuminaryMouse"),
        host: "Luminary & <goat>",
      },
    );
    data.cellLines.push({
      ...fixtureCellLine("c-fixture-hl", "<i>Fixture</i> line"),
      what: "Luminary cortical organoid",
      refs: [99000911],
    });
    data.papers.push({
      ...fixturePaper("p-fixture-hl", 99000911),
      authors: ["Fixture A", "Luminary B"],
      lang: "LuminaryLang",
    });
    data.gaps.push({
      type: "gap",
      id: "g-fixture-hl",
      name: "Fixture gap",
      what: "Missing Luminary baseline",
      areas: [area],
    });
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
  assert.ok(
    cellHtml("p-fixture-hl", ".meta").includes("in <mark>Luminary</mark>Lang"),
  );
  assert.equal(
    cellHtml("g-fixture-hl", ".meta"),
    "Missing <mark>Luminary</mark> baseline",
  );
});
