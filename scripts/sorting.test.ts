import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import {
  FACET_KEYS,
  activeFilterChips,
  createFacets,
  emptyFilters,
  facetApplies,
  isFacetKey,
  pruneFilters,
} from "../src/facets.ts";
import {
  DEFAULT_SORT,
  compareRows,
  isSort,
  isSortKey,
  mobileSortFor,
  mobileSortOptions,
  sortForColumns,
  sortForTab,
  sortOptionValue,
  toggleSort,
  type Sort,
} from "../src/sorting.ts";
import type { DirectoryData, Resource } from "../src/types.ts";
import {
  catalogOf,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureGap,
  fixturePaper,
  fixtureReagent,
  fixtureUse,
} from "./fixtures.ts";

function buildRows(partial: Partial<DirectoryData>): Resource[] {
  return catalogOf(partial).all;
}

function sortedIds(rows: Resource[], sort: Sort): string[] {
  return [...rows].sort((a, b) => compareRows(a, b, sort)).map((r) => r.id);
}

test("toggleSort flips direction on the active key and uses each column's default direction on a new key", () => {
  assert.deepEqual(toggleSort({ key: "year", dir: "desc" }, "year"), {
    key: "year",
    dir: "asc",
  });
  assert.deepEqual(toggleSort({ key: "az", dir: "asc" }, "year"), {
    key: "year",
    dir: "desc",
  });
  assert.deepEqual(toggleSort({ key: "az", dir: "asc" }, "evidence"), {
    key: "evidence",
    dir: "desc",
  });
  assert.deepEqual(toggleSort({ key: "year", dir: "desc" }, "az"), {
    key: "az",
    dir: "asc",
  });
  assert.deepEqual(toggleSort({ key: "year", dir: "desc" }, "species"), {
    key: "species",
    dir: "asc",
  });
  assert.deepEqual(toggleSort({ key: "year", dir: "desc" }, "access"), {
    key: "access",
    dir: "asc",
  });
});

test("isSortKey and isSort validate saved sort descriptors", () => {
  assert.equal(isSortKey("year"), true);
  assert.equal(isSortKey("retired"), false);
  assert.equal(isSortKey(null), false);
  assert.equal(isSort({ key: "az", dir: "asc" }), true);
  assert.equal(isSort({ key: "retired", dir: "asc" }), false);
  assert.equal(isSort({ key: "az", dir: "up" }), false);
  assert.equal(isSort(null), false);
});

test("compareRows pins missing year at the bottom in both asc and desc", () => {
  const rows = buildRows({
    datasets: [
      fixtureDataset("d-undef-1", { name: "Alpha" }),
      fixtureDataset("d-undef-2", { name: "Beta" }),
      fixtureDataset("d-2019", { name: "Gamma", year: 2019 }),
      fixtureDataset("d-2024", { name: "Delta", year: 2024 }),
      fixtureDataset("d-2021", { name: "Epsilon", year: 2021 }),
    ],
  });

  const desc = sortedIds(rows, { key: "year", dir: "desc" });
  assert.deepEqual(desc.slice(0, 3), ["d-2024", "d-2021", "d-2019"]);
  assert.deepEqual(new Set(desc.slice(3)), new Set(["d-undef-1", "d-undef-2"]));

  const asc = sortedIds(rows, { key: "year", dir: "asc" });
  assert.deepEqual(asc.slice(0, 3), ["d-2019", "d-2021", "d-2024"]);
  assert.deepEqual(new Set(asc.slice(3)), new Set(["d-undef-1", "d-undef-2"]));
});

test("compareRows pins missing access at the bottom in both directions while keeping rank 0 valid", () => {
  const rows = buildRows({
    gaps: [fixtureGap("g-missing-access", { year: 2026 })],
    datasets: [
      fixtureDataset("d-authors", { access: "authors", year: 2022 }),
      fixtureDataset("d-open", { access: "open", year: 2021 }),
    ],
    cellLines: [fixtureCellLine("c-repo", { name: "Repo line", year: 2020 })],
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
      fixtureDataset("d-empty", { species: [], year: 2026 }),
      fixtureDataset("d-axolotl", { species: ["Axolotl"], year: 2025 }),
      fixtureDataset("d-celegans", { species: ["C. elegans"], year: 2024 }),
      fixtureDataset("d-zebra", { species: ["Zebrafish"], year: 2023 }),
      fixtureDataset("d-monkey", { species: ["Monkey"], year: 2022 }),
      fixtureDataset("d-rat", { species: ["Rat"], year: 2021 }),
      fixtureDataset("d-mouse", { species: ["Mouse"], year: 2020 }),
      fixtureDataset("d-human", { species: ["Human"], year: 2019 }),
      fixtureDataset("d-human-mouse", {
        species: ["Mouse", "Human"],
        year: 2018,
      }),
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
  const rows = buildRows({
    papers: [
      fixturePaper("p-no-ev-old", { year: 2018 }),
      fixturePaper("p-no-ev-new", { year: 2025 }),
    ],
    antibodies: [
      fixtureAntibody("a-score-0", { year: 2020 }),
      fixtureAntibody("a-score-1", {
        year: 2021,
        uses: [fixtureUse({ status: "listed", year: 2025 })],
      }),
      fixtureAntibody("a-score-2", {
        year: 2022,
        uses: [fixtureUse({ status: "verified", year: 2025 })],
      }),
      fixtureAntibody("a-score-3", {
        year: 2023,
        uses: [fixtureUse({ status: "verified", ko: true, year: 2025 })],
      }),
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
      fixtureReagent("rg-older", { name: "Same", year: 2019 }),
      fixtureReagent("rg-newer", { name: "Same", year: 2024 }),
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

test("sortForTab opens evidence-only tabs sorted by evidence and clears evidence sort elsewhere", () => {
  const antibodies = buildRows({ antibodies: [fixtureAntibody("a-tab-sort")] });
  const papers = buildRows({ papers: [fixturePaper("p-tab-sort")] });
  assert.deepEqual(
    sortForTab(DEFAULT_SORT, antibodies, { species: true, evidence: true }),
    { key: "evidence", dir: "desc" },
  );
  assert.deepEqual(
    sortForTab({ key: "evidence", dir: "desc" }, papers, {
      species: true,
      evidence: false,
    }),
    DEFAULT_SORT,
  );
  assert.deepEqual(
    sortForTab(DEFAULT_SORT, [], { species: false, evidence: false }),
    DEFAULT_SORT,
  );
});

test("activeFilterChips emits removable chip descriptors in sidebar FACET_KEYS order and pruneFilters clears inactive facets", () => {
  assert.deepEqual(FACET_KEYS, ["areas", "rtype", "access", "sp", "ev"]);
  const catalog = catalogOf({
    datasets: [fixtureDataset("d-worm", { species: ["C. elegans"] })],
  });
  const facets = createFacets(catalog);
  const firstArea = content.taxonomy.areas[0];
  const filters = emptyFilters();
  filters.areas.add(firstArea.id);
  filters.rtype.add("antibody");
  filters.access.add("repository");
  filters.sp.add("C. elegans");
  filters.ev.add("3");

  assert.equal(isFacetKey("rtype"), true);
  assert.equal(isFacetKey("unknown"), false);
  assert.equal(isFacetKey(42), false);

  assert.deepEqual(activeFilterChips(filters, facets), [
    { key: "areas", value: firstArea.id, label: firstArea.name },
    { key: "rtype", value: "antibody", label: "Antibodies" },
    { key: "access", value: "repository", label: "Order from a repository" },
    { key: "sp", value: "C. elegans", label: "C. elegans" },
    {
      key: "ev",
      value: "3",
      label: "Strong: verified knockout/knockdown or 2+ labs",
    },
  ]);

  pruneFilters(filters, ["sp"]);
  assert.deepEqual(activeFilterChips(filters, facets), [
    { key: "sp", value: "C. elegans", label: "C. elegans" },
  ]);
});

test("facetApplies requires every row to have a value and at least one narrowing choice", () => {
  const single = buildRows({
    datasets: [
      fixtureDataset("d-1", { species: ["Human"] }),
      fixtureDataset("d-2", { species: ["Human"] }),
    ],
  });
  const mixed = buildRows({
    datasets: [
      fixtureDataset("d-1", { species: ["Human"] }),
      fixtureDataset("d-2", { species: ["Mouse"] }),
    ],
  });
  const missing = buildRows({
    datasets: [
      fixtureDataset("d-1", { species: ["Human"] }),
      fixtureDataset("d-2", { species: [] }),
    ],
  });

  assert.equal(
    facetApplies(single, (r) => r.species),
    false,
  );
  assert.equal(
    facetApplies(mixed, (r) => r.species),
    true,
  );
  assert.equal(
    facetApplies(missing, (r) => r.species),
    false,
  );
});
