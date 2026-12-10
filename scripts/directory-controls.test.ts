import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { JSDOM } from "jsdom";
import { content } from "#content/index.ts";
import { startDirectory } from "../src/app.ts";
import { createCatalog, sortSpecies, SPECIES_ORDER } from "../src/catalog.ts";
import { element } from "../src/dom.ts";
import { evaluateEvidence } from "../src/evidence.ts";
import {
  activeFilterChips,
  createFacets,
  type FacetKey,
} from "../src/facets.ts";
import { compareButtonLabel, type DirectoryRow } from "../src/presentation.ts";
import { searchText } from "../src/search.ts";
import {
  DEFAULT_SORT,
  compareRows,
  defaultSortDir,
  mobileSortFor,
  mobileSortOptions,
  sortForColumns,
  sortOptionValue,
  type Sort,
} from "../src/sorting.ts";
import { STATE_KEY } from "../src/storage.ts";
import type { DirectoryData, Gap, PatientResource } from "../src/types.ts";
import { renderTemplate } from "./build.ts";
import {
  area,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixturePaper,
  fixtureReagent,
} from "./fixtures.ts";

const template = await renderTemplate();

function catalogOf(partial: Partial<DirectoryData>) {
  return createCatalog({
    ...content,
    data: {
      papers: [],
      cellLines: [],
      organisms: [],
      datasets: [],
      antibodies: [],
      reagents: [],
      tools: [],
      patients: [],
      gaps: [],
      citationStubs: [],
      asOf: "2026-01-01T00:00:00Z",
      ...partial,
    },
  });
}

function buildRows(partial: Partial<DirectoryData>): DirectoryRow[] {
  const catalog = catalogOf(partial);
  return catalog.all.map((r) => ({
    ...r,
    evidence: evaluateEvidence(r, catalog),
    searchText: searchText(r, catalog),
  }));
}

function sortedIds(rows: DirectoryRow[], sort: Sort): string[] {
  return [...rows].sort((a, b) => compareRows(a, b, sort)).map((r) => r.id);
}

function fixturePatient(
  id: string,
  species: string[],
  year: number,
): PatientResource {
  return {
    type: "patient",
    id,
    name: `Fixture patient resource ${id}`,
    what: "Patient resource fixture",
    species,
    year,
    access: "open",
    where: "Fixture clinic",
    url: `https://directory.test/${id}`,
    areas: [area],
  };
}

function openFixtureDirectory(
  t: TestContext,
  partial: Partial<DirectoryData>,
  savedSort?: Sort,
) {
  const errors: string[] = [];
  const dom = new JSDOM(template, {
    url: "https://directory.test/",
    beforeParse(window) {
      if (savedSort)
        window.localStorage.setItem(
          STATE_KEY,
          JSON.stringify({ sort: savedSort }),
        );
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
  const catalog = catalogOf(partial);
  startDirectory(catalog, dom.window.document);
  return { document: dom.window.document, window: dom.window, catalog };
}

function rowIds(document: Document): string[] {
  return Array.from(document.querySelectorAll("#rows [data-open]"), (el) => {
    const id = el.getAttribute("data-open");
    assert.ok(id);
    return id;
  });
}

function ariaSort(document: Document, key: string) {
  return element(document, `th[data-sort="${key}"]`).getAttribute("aria-sort");
}

function facetInput(document: Document, key: FacetKey, value: string) {
  return element(
    document,
    `input[data-key="${key}"][value="${value}"]`,
    "input",
  );
}

test("sortSpecies orders known species by SPECIES_ORDER and unknown species alphabetically afterward", () => {
  const input = [
    "Zebra finch",
    "Yeast",
    "axolotl",
    "Mouse",
    "Chicken",
    "Human",
    "C. elegans",
    "Ferret",
  ];
  const snapshot = [...input];
  const ordered = sortSpecies(input);

  assert.deepEqual(input, snapshot, "does not mutate input");
  assert.deepEqual(ordered, [
    "Human",
    "Mouse",
    "C. elegans",
    "Yeast",
    "axolotl",
    "Chicken",
    "Ferret",
    "Zebra finch",
  ]);
  assert.ok(ordered.indexOf("Human") < ordered.indexOf("axolotl"));
  assert.ok(
    ordered.indexOf(SPECIES_ORDER.at(-1) ?? "Yeast") <
      ordered.indexOf("axolotl"),
  );
});

test("defaultSortDir defaults year and evidence to desc and other columns to asc", () => {
  assert.equal(defaultSortDir("year"), "desc");
  assert.equal(defaultSortDir("evidence"), "desc");
  assert.equal(defaultSortDir("az"), "asc");
  assert.equal(defaultSortDir("species"), "asc");
  assert.equal(defaultSortDir("access"), "asc");
});

test("compareRows pins missing year at the bottom in both asc and desc", () => {
  const rows = buildRows({
    datasets: [
      { ...fixtureDataset("d-undef"), name: "Alpha" },
      { ...fixtureDataset("d-null"), name: "Beta", year: null },
      { ...fixtureDataset("d-2019"), name: "Gamma", year: 2019 },
      { ...fixtureDataset("d-2024"), name: "Delta", year: 2024 },
      { ...fixtureDataset("d-2021"), name: "Epsilon", year: 2021 },
    ],
  });

  const desc = sortedIds(rows, { key: "year", dir: "desc" });
  assert.deepEqual(desc.slice(0, 3), ["d-2024", "d-2021", "d-2019"]);
  assert.deepEqual(new Set(desc.slice(3)), new Set(["d-undef", "d-null"]));

  const asc = sortedIds(rows, { key: "year", dir: "asc" });
  assert.deepEqual(asc.slice(0, 3), ["d-2019", "d-2021", "d-2024"]);
  assert.deepEqual(new Set(asc.slice(3)), new Set(["d-undef", "d-null"]));
});

test("compareRows pins missing access at the bottom in both directions while keeping rank 0 valid", () => {
  const gap: Gap = {
    type: "gap",
    id: "g-missing-access",
    name: "Open need",
    what: "Missing access field",
    areas: [area],
    year: 2026,
  };
  const rows = buildRows({
    gaps: [gap],
    datasets: [
      { ...fixtureDataset("d-authors"), access: "authors", year: 2022 },
      { ...fixtureDataset("d-open"), access: "open", year: 2021 },
    ],
    cellLines: [{ ...fixtureCellLine("c-repo", "Repo line"), year: 2020 }],
  });

  assert.deepEqual(sortedIds(rows, { key: "access", dir: "asc" }), [
    "c-repo",
    "d-open",
    "d-authors",
    "g-missing-access",
  ]);
  assert.deepEqual(sortedIds(rows, { key: "access", dir: "desc" }), [
    "d-authors",
    "d-open",
    "c-repo",
    "g-missing-access",
  ]);
});

test("compareRows sorts species in SPECIES_ORDER with unknown alphabetically after and empty pinned at bottom", () => {
  const rows = buildRows({
    datasets: [
      { ...fixtureDataset("d-empty", []), year: 2026 },
      { ...fixtureDataset("d-axolotl", ["Axolotl"]), year: 2025 },
      { ...fixtureDataset("d-celegans", ["C. elegans"]), year: 2024 },
      { ...fixtureDataset("d-zebra", ["Zebrafish"]), year: 2023 },
      { ...fixtureDataset("d-monkey", ["Monkey"]), year: 2022 },
      { ...fixtureDataset("d-rat", ["Rat"]), year: 2021 },
      { ...fixtureDataset("d-mouse", ["Mouse"]), year: 2020 },
      { ...fixtureDataset("d-human", ["Human"]), year: 2019 },
      {
        ...fixtureDataset("d-human-mouse", ["Mouse", "Human"]),
        year: 2018,
      },
    ],
  });

  assert.deepEqual(sortedIds(rows, { key: "species", dir: "asc" }), [
    "d-human",
    "d-human-mouse",
    "d-mouse",
    "d-rat",
    "d-monkey",
    "d-zebra",
    "d-celegans",
    "d-axolotl",
    "d-empty",
  ]);
  assert.deepEqual(sortedIds(rows, { key: "species", dir: "desc" }), [
    "d-axolotl",
    "d-celegans",
    "d-zebra",
    "d-monkey",
    "d-rat",
    "d-mouse",
    "d-human-mouse",
    "d-human",
    "d-empty",
  ]);
});

test("compareRows pins missing evidence at the bottom in both directions and keeps score 0 valid", () => {
  const use = {
    au: "Fixture A",
    year: 2025,
    jr: "Fixture journal",
    app: "WB",
    src: "Fixture",
  };
  const rows = buildRows({
    papers: [
      { ...fixturePaper("p-no-ev-old", 99000901), year: 2018 },
      { ...fixturePaper("p-no-ev-new", 99000902), year: 2025 },
    ],
    antibodies: [
      { ...fixtureAntibody("a-score-0"), year: 2020 },
      {
        ...fixtureAntibody("a-score-1"),
        year: 2021,
        uses: [{ ...use, status: "listed" }],
      },
      {
        ...fixtureAntibody("a-score-2"),
        year: 2022,
        uses: [{ ...use, status: "verified" }],
      },
      {
        ...fixtureAntibody("a-score-3"),
        year: 2023,
        uses: [{ ...use, status: "verified", ko: true }],
      },
    ],
  });

  assert.deepEqual(sortedIds(rows, { key: "evidence", dir: "desc" }), [
    "a-score-3",
    "a-score-2",
    "a-score-1",
    "a-score-0",
    "p-no-ev-new",
    "p-no-ev-old",
  ]);
  assert.deepEqual(sortedIds(rows, { key: "evidence", dir: "asc" }), [
    "a-score-0",
    "a-score-1",
    "a-score-2",
    "a-score-3",
    "p-no-ev-new",
    "p-no-ev-old",
  ]);
});

test("compareRows uses year descending as tiebreaker when compared values match", () => {
  const rows = buildRows({
    reagents: [
      { ...fixtureReagent("rg-older", ["Human"]), name: "Same", year: 2019 },
      { ...fixtureReagent("rg-newer", ["Human"]), name: "Same", year: 2024 },
    ],
  });
  assert.deepEqual(sortedIds(rows, { key: "az", dir: "asc" }), [
    "rg-newer",
    "rg-older",
  ]);
  assert.deepEqual(sortedIds(rows, { key: "species", dir: "asc" }), [
    "rg-newer",
    "rg-older",
  ]);
});

test("mobileSortOptions filters by visible columns and mobileSortFor resolves known values", () => {
  const values = (cols: { species: boolean; evidence: boolean }) =>
    mobileSortOptions(cols).map(sortOptionValue);

  assert.ok(
    values({ species: true, evidence: true }).includes("evidence:desc"),
  );
  assert.ok(values({ species: true, evidence: true }).includes("species:asc"));
  assert.ok(
    !values({ species: true, evidence: false }).includes("evidence:desc"),
  );
  assert.ok(
    !values({ species: false, evidence: true }).includes("species:asc"),
  );

  assert.deepEqual(mobileSortFor("evidence:desc"), {
    key: "evidence",
    dir: "desc",
  });
  assert.deepEqual(mobileSortFor("species:asc"), {
    key: "species",
    dir: "asc",
  });
  assert.equal(mobileSortFor("species:desc"), undefined);
  assert.equal(mobileSortFor("retired:asc"), undefined);
  assert.equal(mobileSortFor(""), undefined);
});

test("sortForColumns falls back to DEFAULT_SORT only when an optional sort column is hidden", () => {
  assert.deepEqual(
    sortForColumns(
      { key: "species", dir: "asc" },
      { species: false, evidence: true },
    ),
    DEFAULT_SORT,
  );
  assert.deepEqual(
    sortForColumns(
      { key: "species", dir: "desc" },
      { species: false, evidence: false },
    ),
    DEFAULT_SORT,
  );
  assert.deepEqual(
    sortForColumns(
      { key: "evidence", dir: "asc" },
      { species: true, evidence: false },
    ),
    DEFAULT_SORT,
  );
  assert.deepEqual(
    sortForColumns(
      { key: "species", dir: "desc" },
      { species: true, evidence: false },
    ),
    { key: "species", dir: "desc" },
  );
  assert.deepEqual(
    sortForColumns(
      { key: "evidence", dir: "desc" },
      { species: false, evidence: true },
    ),
    { key: "evidence", dir: "desc" },
  );
  assert.deepEqual(
    sortForColumns(
      { key: "az", dir: "asc" },
      { species: false, evidence: false },
    ),
    { key: "az", dir: "asc" },
  );
});

test("activeFilterChips emits removable chip descriptors for all 5 facet keys", () => {
  const catalog = catalogOf({
    datasets: [fixtureDataset("d-worm", ["C. elegans"])],
  });
  const facets = createFacets(catalog);
  const firstArea = content.taxonomy.areas[0];
  const filters: Record<FacetKey, Set<string>> = {
    areas: new Set([firstArea.id]),
    access: new Set(["repository"]),
    sp: new Set(["C. elegans"]),
    ev: new Set(["3"]),
    rtype: new Set(["antibody"]),
  };

  assert.deepEqual(activeFilterChips(filters, facets), [
    { key: "areas", value: firstArea.id, label: firstArea.name },
    { key: "access", value: "repository", label: "Order from a repository" },
    { key: "sp", value: "C. elegans", label: "C. elegans" },
    {
      key: "ev",
      value: "3",
      label: "Strong: verified knockout/knockdown or 2+ labs",
    },
    { key: "rtype", value: "antibody", label: "Antibodies" },
  ]);
});

test("compareButtonLabel returns consistent wording for selected state", () => {
  assert.equal(compareButtonLabel(false), "Add to comparison");
  assert.equal(compareButtonLabel(true), "Remove from comparison");
});

test("facet checkboxes omit id/for attributes and preserve focus when toggled", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    datasets: [
      fixtureDataset("d-human", ["Human"]),
      fixtureDataset("d-worm", ["C. elegans"]),
    ],
  });
  const checkbox = facetInput(document, "sp", "C. elegans");
  const label = checkbox.closest("label");
  assert.ok(label);
  assert.equal(checkbox.getAttribute("id"), null);
  assert.equal(label.getAttribute("for"), null);

  checkbox.click();
  const active = document.activeElement;
  assert.ok(active instanceof window.HTMLInputElement);
  assert.equal(active.dataset.key, "sp");
  assert.equal(active.value, "C. elegans");
  assert.equal(active.checked, true);
});

test("active filter chips cover non-area facets, update Filters count, and manage focus on removal", (t) => {
  const { document } = openFixtureDirectory(t, {
    antibodies: [
      fixtureAntibody("a-human", "Human"),
      fixtureAntibody("a-mouse", "Mouse"),
    ],
    reagents: [
      fixtureReagent("rg-human", ["Human"]),
      fixtureReagent("rg-mouse", ["Mouse"]),
    ],
  });

  element(document, "#tab-reagents").click();
  facetInput(document, "sp", "Human").click();
  facetInput(document, "rtype", "antibody").click();

  assert.equal(element(document, "#facet-toggle").textContent, "Filters (2)");
  const chips = () =>
    Array.from(document.querySelectorAll<HTMLButtonElement>("#achips .achip"));
  assert.deepEqual(
    chips().map((c) => [c.dataset.k, c.dataset.v]),
    [
      ["sp", "Human"],
      ["rtype", "antibody"],
    ],
  );

  chips()[0]?.click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters (1)");
  assert.equal(chips().length, 1);
  assert.equal(document.activeElement, chips()[0]);

  chips()[0]?.click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters");
  assert.equal(chips().length, 0);
  assert.equal(document.activeElement, element(document, "#count"));

  facetInput(document, "sp", "Mouse").click();
  element(document, "#clear").click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters");
  assert.equal(document.activeElement, element(document, "#count"));
});

test("mobile sort renders options dynamically, sorts the table, and clears stale selection on unmatched desktop sort", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    papers: [
      { ...fixturePaper("p-mouse", 99000911, ["Mouse"]), year: 2020 },
      { ...fixturePaper("p-human", 99000912, ["Human"]), year: 2024 },
    ],
    antibodies: [
      {
        ...fixtureAntibody("a-strong", "Human"),
        year: 2021,
        uses: [
          {
            status: "verified",
            au: "Fixture A",
            year: 2025,
            jr: "Fixture journal",
            app: "WB",
            ko: true,
            src: "Fixture",
          },
        ],
      },
      { ...fixtureAntibody("a-weak", "Mouse"), year: 2023 },
    ],
  });

  const msort = element(document, "#msort", "select");
  const optionValues = () => Array.from(msort.options, (o) => o.value);

  assert.ok(optionValues().includes("evidence:desc"));
  assert.ok(optionValues().includes("species:asc"));
  assert.equal(msort.value, "year:desc");

  element(document, "#tab-paper").click();
  assert.ok(!optionValues().includes("evidence:desc"));
  assert.ok(optionValues().includes("species:asc"));

  // Empty tab must not switch sort to evidence:desc.
  element(document, "#tab-gap").click();
  assert.equal(
    element(document, 'th[data-sort="year"]').getAttribute("aria-sort"),
    "descending",
  );
  assert.ok(!optionValues().includes("evidence:desc"));
  assert.ok(!optionValues().includes("species:asc"));

  element(document, "#tab-all").click();
  element(document, 'th[data-sort="evidence"] button', "button").click();
  assert.equal(
    element(document, 'th[data-sort="evidence"]').getAttribute("aria-sort"),
    "descending",
  );
  assert.equal(msort.value, "evidence:desc");
  assert.deepEqual(rowIds(document).slice(0, 2), ["a-strong", "a-weak"]);

  msort.value = "year:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(
    element(document, 'th[data-sort="year"]').getAttribute("aria-sort"),
    "ascending",
  );
  assert.equal(rowIds(document)[0], "p-mouse");
  assert.equal(
    window.localStorage.getItem(STATE_KEY),
    JSON.stringify({ sort: { key: "year", dir: "asc" } }),
  );

  // Unmatched desktop sort (species:desc) clears the mobile menu rather than showing a stale option.
  const speciesBtn = element(
    document,
    'th[data-sort="species"] button',
    "button",
  );
  speciesBtn.click();
  assert.equal(msort.value, "species:asc");
  speciesBtn.click();
  assert.equal(
    element(document, 'th[data-sort="species"]').getAttribute("aria-sort"),
    "descending",
  );
  assert.equal(msort.value, "");
  assert.equal(msort.selectedIndex, -1);

  msort.value = "year:desc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(msort.value, "year:desc");
  assert.equal(rowIds(document)[0], "p-human");
});

test("switching to a tab that hides the active sort column falls back to year:desc for both table and menu", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    papers: [
      { ...fixturePaper("p-mouse", 99000921, ["Mouse"]), year: 2024 },
      { ...fixturePaper("p-human", 99000922, ["Human"]), year: 2020 },
    ],
    patients: [
      fixturePatient("pt-older", ["Human"], 2021),
      fixturePatient("pt-newer", ["Human"], 2025),
    ],
    antibodies: [
      { ...fixtureAntibody("a-human", "Human"), year: 2022 },
      { ...fixtureAntibody("a-mouse", "Mouse"), year: 2023 },
    ],
  });

  const msort = element(document, "#msort", "select");

  // Select species:asc via mobile sort on All, then switch to Patients (hides Species).
  msort.value = "species:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(ariaSort(document, "species"), "ascending");
  assert.equal(msort.value, "species:asc");

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "species"), "none");
  assert.deepEqual(rowIds(document), ["pt-newer", "pt-older"]);

  // Switching back to All uses the fallback year:desc rather than a stale species sort.
  element(document, "#tab-all").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(rowIds(document)[0], "pt-newer");

  // Clicking Year once on Patients after fallback toggles immediately to year:asc.
  msort.value = "species:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  element(document, "#tab-patient").click();
  element(document, 'th[data-sort="year"] button', "button").click();
  assert.equal(ariaSort(document, "year"), "ascending");
  assert.equal(msort.value, "year:asc");
  assert.deepEqual(rowIds(document), ["pt-older", "pt-newer"]);

  // Desktop-only species:desc stays active where Species is visible (All, Papers),
  // but falls back to year:desc on Patients where Species is hidden.
  element(document, "#tab-all").click();
  const speciesBtn = element(
    document,
    'th[data-sort="species"] button',
    "button",
  );
  speciesBtn.click();
  speciesBtn.click();
  assert.equal(ariaSort(document, "species"), "descending");
  assert.equal(msort.value, "");

  element(document, "#tab-paper").click();
  assert.equal(ariaSort(document, "species"), "descending");
  assert.equal(msort.value, "");
  assert.deepEqual(rowIds(document), ["p-mouse", "p-human"]);

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "species"), "none");
  assert.deepEqual(rowIds(document), ["pt-newer", "pt-older"]);

  // Evidence sort (including desktop-only evidence:asc) also falls back when switching off to a tab hiding Evidence.
  element(document, "#tab-all").click();
  const evidenceBtn = element(
    document,
    'th[data-sort="evidence"] button',
    "button",
  );
  evidenceBtn.click();
  evidenceBtn.click();
  assert.equal(ariaSort(document, "evidence"), "ascending");
  assert.equal(msort.value, "");

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "evidence"), "none");
});

test("restoring a saved sort whose column is hidden on the initial tab falls back to year:desc", (t) => {
  // Missing species on one row hides the Species column on All; species:asc would put pt-human first.
  const hiddenSpecies = openFixtureDirectory(
    t,
    {
      patients: [
        fixturePatient("pt-human", ["Human"], 2020),
        fixturePatient("pt-none", [], 2024),
      ],
    },
    { key: "species", dir: "asc" },
  ).document;
  assert.equal(element(hiddenSpecies, "#msort", "select").value, "year:desc");
  assert.equal(ariaSort(hiddenSpecies, "year"), "descending");
  assert.equal(ariaSort(hiddenSpecies, "species"), "none");
  assert.deepEqual(rowIds(hiddenSpecies), ["pt-none", "pt-human"]);

  const hiddenEvidence = openFixtureDirectory(
    t,
    {
      papers: [
        { ...fixturePaper("p-old", 99000931, ["Mouse"]), year: 2020 },
        { ...fixturePaper("p-new", 99000932, ["Human"]), year: 2024 },
      ],
    },
    { key: "evidence", dir: "asc" },
  ).document;
  assert.equal(element(hiddenEvidence, "#msort", "select").value, "year:desc");
  assert.equal(ariaSort(hiddenEvidence, "year"), "descending");
  assert.equal(ariaSort(hiddenEvidence, "evidence"), "none");
  assert.deepEqual(rowIds(hiddenEvidence), ["p-new", "p-old"]);

  const visibleSpecies = openFixtureDirectory(
    t,
    {
      papers: [
        { ...fixturePaper("p-mouse", 99000933, ["Mouse"]), year: 2024 },
        { ...fixturePaper("p-human", 99000934, ["Human"]), year: 2020 },
      ],
    },
    { key: "species", dir: "asc" },
  ).document;
  assert.equal(
    element(visibleSpecies, "#msort", "select").value,
    "species:asc",
  );
  assert.equal(ariaSort(visibleSpecies, "species"), "ascending");
  assert.deepEqual(rowIds(visibleSpecies), ["p-human", "p-mouse"]);
});

test("drawer compare toggle updates in place, tray removal manages focus, and clearing hash closes drawer", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    datasets: [
      fixtureDataset("d-one", ["Human"]),
      fixtureDataset("d-two", ["Mouse"]),
    ],
  });

  element(document, '#rows [data-open="d-one"]', "button").click();
  assert.equal(element(document, "#drawer").hidden, false);
  const toggleBtn = element(document, "#d-body [data-pick-toggle]", "button");
  assert.equal(toggleBtn.textContent, "Add to comparison");
  toggleBtn.click();
  assert.equal(
    element(document, "#d-body [data-pick-toggle]", "button"),
    toggleBtn,
    "updates button in place without rebuilding #d-body",
  );
  assert.equal(toggleBtn.textContent, "Remove from comparison");
  assert.equal(document.activeElement, toggleBtn);

  toggleBtn.click();
  assert.equal(toggleBtn.textContent, "Add to comparison");
  assert.equal(document.activeElement, toggleBtn);
  toggleBtn.click();

  window.history.replaceState(null, "", window.location.pathname);
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
  assert.equal(element(document, "#drawer").hidden, true);

  window.history.replaceState(null, "", "#unknown-id");
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
  assert.equal(element(document, "#drawer").hidden, true);

  element(document, '#rows [data-pick="d-two"]', "input").click();
  const unpickButtons = () =>
    Array.from(
      document.querySelectorAll<HTMLButtonElement>("#picks [data-unpick]"),
    );
  assert.equal(unpickButtons().length, 2);

  unpickButtons()[0]?.click();
  assert.equal(unpickButtons().length, 1);
  assert.equal(document.activeElement, unpickButtons()[0]);

  unpickButtons()[0]?.click();
  assert.equal(element(document, "#tray").hidden, true);
  assert.equal(document.activeElement, element(document, "#count"));

  element(document, '#rows [data-pick="d-one"]', "input").click();
  element(document, "#tray-clear").click();
  assert.equal(element(document, "#tray").hidden, true);
  assert.equal(document.activeElement, element(document, "#count"));
});
