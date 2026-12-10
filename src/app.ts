import type { Catalog } from "./catalog.ts";
import { closest, element } from "./dom.ts";
import { dismissOnBackdrop, setupDrawer } from "./drawer.ts";
import {
  FACET_KEYS,
  activeFilterChips,
  createFacets,
  emptyFilters,
  facetApplies,
  filterRows,
  isFacetKey,
  pruneFilters,
  type FacetKey,
  type Facets,
  type FilterState,
} from "./facets.ts";
import { html, setHtml } from "./html.ts";
import { TYPE_PLURAL, isReagent, pluralize } from "./presentation.ts";
import { createQuery, searchText, type Query } from "./search.ts";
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
  type OptionalColumn,
  type Sort,
} from "./sorting.ts";
import { STATE_KEY, THEME_KEY, readStorage, writeStorage } from "./storage.ts";
import {
  chipsHtml,
  facetFieldsetsHtml,
  rowsHtml,
  tabsHtml,
  trayHtml,
} from "./table.ts";
import type { Resource } from "./types.ts";
import { MAX_COMPARE } from "./ui.ts";

interface Tab {
  readonly id: string;
  readonly name: string;
  readonly rows: readonly Resource[];
  readonly facets: readonly FacetKey[];
  readonly available: Readonly<Record<FacetKey, ReadonlySet<string>>>;
  readonly columns: Record<OptionalColumn, boolean>;
}

const typeTab = (type: Resource["type"]) => ({
  id: type,
  name: TYPE_PLURAL[type],
  matches: (r: Resource) => r.type === type,
});

const TAB_SPECS = [
  typeTab("paper"),
  typeTab("cell-line"),
  typeTab("organism"),
  typeTab("dataset"),
  { id: "reagents", name: TYPE_PLURAL.reagent, matches: isReagent },
  typeTab("tool"),
  typeTab("patient"),
  typeTab("gap"),
] as const;

function buildTab(
  id: string,
  name: string,
  rows: readonly Resource[],
  facets: Facets,
): Tab {
  const tabFacets = FACET_KEYS.filter((key) =>
    facetApplies(rows, facets[key].values),
  );
  return {
    id,
    name,
    rows,
    facets: tabFacets,
    available: {
      areas: new Set(rows.flatMap(facets.areas.values)),
      rtype: new Set(rows.flatMap(facets.rtype.values)),
      access: new Set(rows.flatMap(facets.access.values)),
      sp: new Set(rows.flatMap(facets.sp.values)),
      ev: new Set(rows.flatMap(facets.ev.values)),
    },
    columns: {
      // Column shows where the Species filter does; evidence key and column only where something has evidence.
      species: tabFacets.includes("sp"),
      evidence: rows.some((r) => r.evidence),
    },
  };
}

function readSavedSort(
  window: Pick<Window, "localStorage">,
  columns: Record<OptionalColumn, boolean>,
): Sort {
  const raw = readStorage(window, STATE_KEY);
  if (!raw) return DEFAULT_SORT;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "sort" in parsed &&
      isSort(parsed.sort)
    ) {
      return sortForColumns(parsed.sort, columns);
    }
  } catch {
    // Ignore malformed saved state.
  }
  return DEFAULT_SORT;
}

function setupResponsivePlaceholder(
  input: HTMLInputElement,
  window: Window & typeof globalThis,
): void {
  const full = input.placeholder;
  const mq = window.matchMedia("(max-width: 480px)");
  const fit = () => {
    input.placeholder = mq.matches ? (input.dataset.short ?? full) : full;
  };
  mq.addEventListener("change", fit);
  fit();
}

function setupTheme(
  document: Document,
  window: Window & typeof globalThis,
): void {
  /* Theme: follow the OS unless the reader (or the host page) has set data-theme on <html>. */
  const root = document.documentElement;
  const button = element(document, "#theme", "button");
  const darkMq = window.matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => {
    const t = root.getAttribute("data-theme");
    return t === "dark" || (t !== "light" && darkMq.matches);
  };
  const sync = () => button.setAttribute("aria-pressed", String(isDark()));
  button.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.setAttribute("data-theme", next);
    writeStorage(window, THEME_KEY, next);
  });
  darkMq.addEventListener("change", sync);
  new window.MutationObserver(sync).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  sync();
}

export function startDirectory(catalog: Catalog, document: Document): void {
  const defaultView = document.defaultView;
  if (!defaultView) throw new Error("Directory needs a document with a window");
  const window: Window & typeof globalThis = defaultView;

  const queryInput = element(document, "#q", "input");
  const msort = element(document, "#msort", "select");
  const dirEl = element(document, "#dir");
  const tabsEl = element(document, "#tabs");
  const panelEl = element(document, "#panel");
  const facetsEl = element(document, "#facets");
  const facetGroupsEl = element(document, "#facet-groups");
  const noFiltersEl = element(document, "#nofilters");
  const evLegendEl = element(document, ".evlegend");
  const tableEl = element(document, "table.res");
  const sortHeaders = [
    ...tableEl.querySelectorAll<HTMLTableCellElement>("thead th[data-sort]"),
  ];
  const rowsEl = element(document, "#rows");
  const countEl = element(document, "#count");
  const achipsEl = element(document, "#achips");
  const facetToggleEl = element(document, "#facet-toggle", "button");
  const clearEl = element(document, "#clear", "button");
  const sheet = element(document, "#sheet", "dialog");
  const sheetBody = element(document, "#sh-body");
  const sheetClearEl = element(document, "#sh-clear", "button");
  const sheetDoneEl = element(document, "#sh-done", "button");
  const trayEl = element(document, "#tray");
  const trayTxtEl = element(document, "#tray-txt");
  const picksEl = element(document, "#picks");
  const trayGoEl = element(document, "#tray-go", "button");

  const focusNext = (selector: string) =>
    (document.querySelector<HTMLElement>(selector) ?? countEl).focus();

  setupResponsivePlaceholder(queryInput, window);
  setupTheme(document, window);

  const searchIndex = new Map(
    catalog.all.map((r) => [r.id, searchText(r, catalog)]),
  );
  const picked = new Map<string, Resource>();
  const facets = createFacets(catalog);

  const allTab = buildTab("all", "All", catalog.all, facets);
  const tabs: readonly Tab[] = [
    allTab,
    ...TAB_SPECS.map(({ id, name, matches }) =>
      buildTab(id, name, catalog.all.filter(matches), facets),
    ),
  ];

  const state: {
    query: Query;
    tab: Tab;
    filters: FilterState;
    sort: Sort;
  } = {
    query: createQuery(""),
    tab: allTab,
    filters: emptyFilters(),
    sort: readSavedSort(window, allTab.columns),
  };

  function setSort(next: Sort): void {
    if (next.key === state.sort.key && next.dir === state.sort.dir) return;
    state.sort = next;
    writeStorage(window, STATE_KEY, JSON.stringify({ sort: state.sort }));
  }

  const filtered = (tab: Tab, skip?: FacetKey): Resource[] =>
    filterRows(
      tab.rows,
      state.query,
      searchIndex,
      state.filters,
      facets,
      tab.facets,
      skip,
    );

  function renderTable(activeRows = filtered(state.tab)): void {
    const cols = state.tab.columns;
    tableEl.classList.toggle("noev", !cols.evidence);
    evLegendEl.hidden = !cols.evidence;
    tableEl.classList.toggle("nosp", !cols.species);
    setHtml(
      msort,
      mobileSortOptions(cols).map(
        (o) => html`<option value="${sortOptionValue(o)}">${o.label}</option>`,
      ),
    );
    msort.value = sortOptionValue(state.sort);

    const sorted = [...activeRows].sort((a, b) =>
      compareRows(a, b, state.sort),
    );
    const countLabel = pluralize(sorted.length, "resource");
    countEl.textContent = countLabel;
    sheetDoneEl.textContent = `Show ${countLabel}`;

    for (const th of sortHeaders) {
      th.setAttribute(
        "aria-sort",
        th.dataset.sort === state.sort.key
          ? state.sort.dir === "asc"
            ? "ascending"
            : "descending"
          : "none",
      );
    }
    setHtml(rowsEl, rowsHtml(sorted, catalog, state.query, picked));
  }

  function renderTray(): void {
    const n = picked.size;
    trayEl.hidden = !n;
    trayTxtEl.textContent =
      n < 2 ? "Tick one more to compare" : `${n} of ${MAX_COMPARE} selected`;
    setHtml(picksEl, trayHtml(picked));
    trayGoEl.disabled = n < 2;
  }

  function render(): void {
    let activeRows: Resource[] = [];
    setHtml(
      tabsEl,
      tabsHtml(
        tabs.map((tab) => {
          const rows = filtered(tab);
          if (tab === state.tab) activeRows = rows;
          return {
            id: tab.id,
            name: tab.name,
            count: rows.length,
            selected: tab === state.tab,
          };
        }),
      ),
    );
    panelEl.setAttribute("aria-labelledby", `tab-${state.tab.id}`);

    setHtml(
      facetGroupsEl,
      facetFieldsetsHtml(
        facets,
        state.tab.facets,
        state.tab.available,
        state.filters,
        (key) => filtered(state.tab, key),
      ),
    );
    noFiltersEl.hidden = state.tab.facets.length > 0;

    const chips = activeFilterChips(state.filters, facets);
    setHtml(achipsEl, chipsHtml(chips));
    facetToggleEl.textContent = chips.length
      ? `Filters (${chips.length})`
      : "Filters";
    const hasFilters = chips.length > 0;
    sheetClearEl.hidden = !hasFilters;
    clearEl.hidden = !state.query.text && !hasFilters;

    renderTable(activeRows);
    renderTray();
  }

  function togglePick(id: string): void {
    if (!picked.delete(id)) {
      const resource = catalog.byId.get(id);
      if (!resource || picked.size >= MAX_COMPARE) return;
      picked.set(id, resource);
    }
    renderTable();
    renderTray();
  }

  function selectTab(tab: Tab): void {
    if (state.tab !== tab) {
      state.tab = tab;
      pruneFilters(state.filters, tab.facets);
      setSort(sortForTab(state.sort, tab.rows, tab.columns));
    }
    render();
    element(document, `#tab-${tab.id}`).focus();
  }

  const drawer = setupDrawer({
    catalog,
    document,
    rowsEl,
    focusFallback: queryInput,
    picked,
    getQuery: () => state.query,
    onTogglePick: togglePick,
  });

  /* On narrow screens the sidebar becomes a bottom sheet (a modal <dialog>) opened by the
     Filters button, with the live result count on its Show button. The same #facets element
     moves between the sidebar and the sheet, so its listeners and state stay put. Same
     breakpoint as styles.css. */
  const narrowMq = window.matchMedia("(max-width: 880px)");
  const placeFacets = () => {
    if (narrowMq.matches) sheetBody.append(facetsEl);
    else {
      if (sheet.open) sheet.close();
      dirEl.prepend(facetsEl);
    }
  };
  narrowMq.addEventListener("change", placeFacets);
  placeFacets();

  facetToggleEl.addEventListener("click", () => {
    sheetBody.scrollTop = 0;
    if (!sheet.open) sheet.showModal();
  });
  element(document, "#sh-close", "button").addEventListener("click", () =>
    sheet.close(),
  );
  sheetDoneEl.addEventListener("click", () => sheet.close());
  dismissOnBackdrop(sheet);
  sheetClearEl.addEventListener("click", () => {
    pruneFilters(state.filters, []);
    render();
    sheetDoneEl.focus();
  });

  let searchTimer: number | undefined;
  queryInput.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.query = createQuery(queryInput.value);
      render();
    }, 120);
  });

  tabsEl.addEventListener("click", (e) => {
    const button = closest(e, ".tab");
    const tab = tabs.find((t) => t.id === button?.dataset.type);
    if (tab) selectTab(tab);
  });

  tabsEl.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(state.tab);
    const last = tabs.length - 1;
    const to = {
      ArrowRight: (i + 1) % tabs.length,
      ArrowLeft: (i + last) % tabs.length,
      Home: 0,
      End: last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const tab = tabs[to];
    if (tab) selectTab(tab);
  });

  facetsEl.addEventListener("change", (e) => {
    const input = e.target;
    if (!(input instanceof window.HTMLInputElement)) return;
    const key = input.dataset.key;
    if (!isFacetKey(key)) return;
    if (input.checked) state.filters[key].add(input.value);
    else state.filters[key].delete(input.value);
    render();
    [
      ...element(document, `#f-${key}`).querySelectorAll<HTMLInputElement>(
        "input",
      ),
    ]
      .find((el) => el.value === input.value)
      ?.focus();
  });

  achipsEl.addEventListener("click", (e) => {
    const chip = closest(e, ".achip");
    if (!chip) return;
    const key = chip.dataset.k;
    if (isFacetKey(key) && chip.dataset.v !== undefined)
      state.filters[key].delete(chip.dataset.v);
    render();
    focusNext("#achips .achip");
  });

  clearEl.addEventListener("click", () => {
    state.query = createQuery("");
    queryInput.value = "";
    pruneFilters(state.filters, []);
    render();
    countEl.focus();
  });

  element(tableEl, "thead").addEventListener("click", (e) => {
    const th = closest(e, "th[data-sort]");
    const key = th?.dataset.sort;
    if (!th || !isSortKey(key)) return;
    setSort(toggleSort(state.sort, key));
    renderTable();
    element(th, "button", "button").focus();
  });

  msort.addEventListener("change", () => {
    const next = mobileSortFor(msort.value);
    if (!next) return;
    setSort(next);
    renderTable();
  });

  rowsEl.addEventListener("change", (e) => {
    const checkbox = closest(e, "[data-pick]");
    if (!checkbox?.dataset.pick) return;
    togglePick(checkbox.dataset.pick);
    document.getElementById(checkbox.id)?.focus();
  });

  rowsEl.addEventListener("click", (e) => {
    const button = closest(e, "[data-open]");
    if (button?.dataset.open) drawer.openItem(button.dataset.open, button);
  });

  picksEl.addEventListener("click", (e) => {
    const button = closest(e, "[data-unpick]");
    if (!button?.dataset.unpick) return;
    togglePick(button.dataset.unpick);
    focusNext("#picks [data-unpick]");
  });

  element(document, "#tray-clear", "button").addEventListener("click", () => {
    picked.clear();
    renderTable();
    renderTray();
    countEl.focus();
  });

  trayGoEl.addEventListener("click", () => drawer.openCompare(trayGoEl));

  render();
  drawer.syncFromHash();
}
