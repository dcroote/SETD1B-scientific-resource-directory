import type { Catalog } from "./catalog.ts";
import { comparisonHtml } from "./comparison.ts";
import { detailHtml } from "./details.ts";
import { evaluateEvidence } from "./evidence.ts";
import {
  FACET_KEYS,
  activeFilterChips,
  createFacets,
  facetApplies,
  isFacetKey,
  type FacetKey,
} from "./facets.ts";
import {
  html,
  joinHtml,
  raw,
  setHtml,
  type Html,
  type HtmlValue,
} from "./html.ts";
import {
  applicationBadges,
  compareButtonLabel,
  evidenceChip,
  TYPE_PLURAL,
  accessFor,
  titleOf,
  typeLabel,
  isExperimentalModel,
  isReagent,
  isReview,
  shortCitation,
  type DirectoryRow,
} from "./presentation.ts";
import { createQuery, searchText, type Query } from "./search.ts";
import {
  DEFAULT_SORT,
  compareRows,
  defaultSortDir,
  isSort,
  isSortKey,
  mobileSortFor,
  mobileSortOptions,
  sortForColumns,
  sortOptionValue,
  type OptionalColumn,
  type Sort,
} from "./sorting.ts";
import type { Paper, Resource } from "./types.ts";
import { element } from "./dom.ts";
import { STATE_KEY, THEME_KEY } from "./storage.ts";

export function startDirectory(catalog: Catalog, document: Document) {
  const window = document.defaultView;
  if (!window) throw new Error("Directory needs a document with a window");
  const { location, history, navigator, MutationObserver } = window;
  const { site, citation, asOf } = catalog;
  const $ = (selector: string) => element(document, selector);
  const query = element(document, "#q", "input");
  const msort = element(document, "#msort", "select");
  const focusNext = (selector: string) =>
    (document.querySelector<HTMLElement>(selector) ?? $("#count")).focus();
  const closest = (event: Event, selector: string) => {
    const target = event.target;
    const control =
      target instanceof window.Element ? target.closest(selector) : null;
    return control instanceof window.HTMLElement ? control : null;
  };
  {
    const t = element(document, "#asof", "time"),
      d = new Date(asOf);
    t.dateTime = d.toISOString();
    t.textContent = d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
  {
    const q = query,
      full = q.placeholder,
      mq = window.matchMedia("(max-width: 480px)");
    const fit = () => {
      q.placeholder = mq.matches ? (q.dataset.short ?? full) : full;
    };
    mq.addEventListener("change", fit);
    fit();
  }
  const htmlTitle = (r: Resource): Html =>
    isExperimentalModel(r)
      ? raw(r.name)
      : r.type === "antibody"
        ? html`${r.brand} anti-${r.antigen} <span class="mono">${r.name}</span>`
        : state.query.highlight(titleOf(r));
  const spNote = (r: Resource) =>
    r.type === "antibody" ? "reactivity" : isReview(r) ? "covered" : "";
  const speciesCell = (r: Resource): Html =>
    !r.species.length
      ? html``
      : html`<span class="spl">${r.species.join(", ")}</span>${
          spNote(r) ? html`<span class="spn">${spNote(r)}</span>` : ""
        }`;
  const all: DirectoryRow[] = catalog.all.map((r) => ({
    ...r,
    evidence: evaluateEvidence(r, catalog),
    searchText: searchText(r, catalog),
  }));
  const byId = new Map(all.map((row) => [row.id, row]));
  const picked = new Map<string, DirectoryRow>();

  interface Tab {
    id: string;
    name: string;
    rows: DirectoryRow[];
    facets: FacetKey[];
  }
  const facets = createFacets(catalog);
  const tabDefinitions: {
    id: string;
    name: string;
    matches?: (r: DirectoryRow) => boolean;
  }[] = [
    { id: "all", name: "All", matches: () => true },
    { id: "paper", name: TYPE_PLURAL.paper },
    { id: "cell-line", name: TYPE_PLURAL["cell-line"] },
    { id: "organism", name: TYPE_PLURAL.organism },
    { id: "dataset", name: TYPE_PLURAL.dataset },
    { id: "reagents", name: "Reagents", matches: isReagent },
    { id: "tool", name: TYPE_PLURAL.tool },
    { id: "patient", name: TYPE_PLURAL.patient },
    { id: "gap", name: TYPE_PLURAL.gap },
  ];
  const TABS: Tab[] = tabDefinitions.map(
    ({ id, name, matches = (r: DirectoryRow) => r.type === id }) => {
      const rows = all.filter(matches);
      const tabFacets = FACET_KEYS.filter((key) =>
        facetApplies(rows, facets[key].values),
      );
      return { id, name, rows, facets: tabFacets };
    },
  );

  function visibleColumns(tab: Tab): Record<OptionalColumn, boolean> {
    return {
      species: tab.facets.includes("sp"), // column shows where the Species filter does
      evidence: tab.rows.some((r) => r.evidence), // evidence key and column only where something has evidence
    };
  }

  const initialTab = TABS[0];
  if (!initialTab) throw new Error("No directory tabs");
  const state: {
    query: Query;
    tab: Tab;
    filters: Record<FacetKey, Set<string>>;
    sort: Sort;
  } = {
    query: createQuery(""),
    tab: initialTab,
    filters: {
      areas: new Set(),
      access: new Set(),
      sp: new Set(),
      ev: new Set(),
      rtype: new Set(),
    },
    sort: DEFAULT_SORT,
  };
  try {
    const s: unknown = JSON.parse(
      window.localStorage.getItem(STATE_KEY) || "null",
    );
    if (s && typeof s === "object" && "sort" in s && isSort(s.sort))
      state.sort = sortForColumns(s.sort, visibleColumns(state.tab));
  } catch {
    /* storage unavailable */
  }
  const save = () => {
    try {
      window.localStorage.setItem(
        STATE_KEY,
        JSON.stringify({ sort: state.sort }),
      );
    } catch {
      /* storage unavailable */
    }
  };

  /* ---------- filtering ---------- */
  function filteredRows(tab: Tab, skip?: FacetKey) {
    const active = tab.facets.filter(
      (key) => key !== skip && state.filters[key].size,
    );
    return tab.rows.filter(
      (r) =>
        state.query.matches(r.searchText) &&
        active.every((key) =>
          facets[key].values(r).some((value) => state.filters[key].has(value)),
        ),
    );
  }
  function clearFacets() {
    for (const selected of Object.values(state.filters)) selected.clear();
  }
  function authorLine(r: Paper): HtmlValue {
    const a = r.authors;
    if (!a.length) return r.au;
    if (a.length <= 3) return state.query.highlight(a.join(", "));
    const extra = a.slice(1, -1).filter(state.query.matchesName);
    return html`${state.query.highlight(a[0] ?? r.au)}, …, ${state.query.highlight(a.at(-1) ?? r.au)} <span class="mono">(${a.length} authors)</span>${
      extra.length
        ? html` · also ${joinHtml(extra.slice(0, 3).map(state.query.highlight), ", ")}`
        : ""
    }`;
  }
  function refAuthorHit(r: Resource): Html {
    if (!state.query.text || !r.refs.length) return html``;
    const names = [
      ...new Set(r.refs.flatMap((p) => citation(p).authors)),
    ].filter(state.query.matchesName);
    return names.length
      ? html` · author match: ${joinHtml(names.slice(0, 3).map(state.query.highlight), ", ")}`
      : html``;
  }

  /* ---------- facets, tabs, table ---------- */
  function renderTabs() {
    setHtml(
      $("#tabs"),
      TABS.map((t) => {
        const gap = t.id === "gap" ? " gap" : "";
        const selected = state.tab === t;
        return html`<button type="button" class="tab${gap}" role="tab" id="tab-${t.id}" aria-selected="${selected ? "true" : "false"}" aria-controls="panel" tabindex="${selected ? 0 : -1}" data-type="${t.id}"><span class="lbl">${t.name}</span> <span class="n">${filteredRows(t).length}</span></button>`;
      }),
    );
    $("#panel").setAttribute("aria-labelledby", "tab-" + state.tab.id);
  }
  function renderOptions(key: FacetKey) {
    const { options, values } = facets[key];
    const selected = state.filters[key];
    const available = new Set(state.tab.rows.flatMap(values));
    const matching = filteredRows(state.tab, key);
    setHtml(
      $("#f-" + key),
      options
        .filter((it) => selected.has(it.id) || available.has(it.id))
        .map((it) => {
          const n = matching.filter((r) => values(r).includes(it.id)).length;
          return html`<label class="opt${n ? "" : " zero"}"><input type="checkbox" data-key="${key}" value="${it.id}" ${selected.has(it.id) ? "checked" : ""}>${it.name}<span class="n">${n}</span></label>`;
        }),
    );
  }
  function metaOf(r: DirectoryRow): HtmlValue {
    if (r.type === "paper")
      return html`${authorLine(r)} · <i>${r.jr}</i> · <span class="mono">${
        r.pmid === null ? `DOI ${r.doi}` : `PMID ${r.pmid}`
      }</span>${r.lang ? ` · in ${r.lang}` : ""}${
        r.nrep ? html` · ${state.query.highlight(r.nrep)}` : ""
      }`;
    if (isExperimentalModel(r))
      return html`${r.what}${
        r.refs.length
          ? html` · described in ${joinHtml(r.refs.map(citation).map(shortCitation), ", ")}`
          : ""
      }${refAuthorHit(r)}`;
    if (r.type === "antibody")
      return joinHtml(
        [
          r.target ? site.targetAntibodyLabel : r.host,
          r.apps ? `vendor-listed ${r.apps}` : "",
          r.react && !r.target ? `reacts with ${r.react}` : "",
          r.usedIn ? `used in ${r.usedIn}` : "",
        ],
        " · ",
      );
    if (
      r.type === "dataset" ||
      r.type === "reagent" ||
      r.type === "patient" ||
      r.type === "tool"
    )
      return state.query.highlight(r.what || "");
    return r.what || "";
  }
  function accessCell(r: Resource): Html {
    const A = accessFor(r);
    return html`<span class="stack">${
      A ? html`<span class="pill ${A.pill}">${A.short}</span>` : ""
    }${
      isExperimentalModel(r) && r.confirm
        ? html`<span class="pill confirm">Confirm</span>`
        : ""
    }${
      r.type === "paper" && r.alias
        ? html`<span class="pill confirm mono" title="Indexed under the older gene name">${r.alias}</span>`
        : ""
    }</span>`;
  }
  function renderTable() {
    const cols = visibleColumns(state.tab);
    $("table.res").classList.toggle("noev", !cols.evidence);
    $(".evlegend").hidden = !cols.evidence;
    $("table.res").classList.toggle("nosp", !cols.species);
    setHtml(
      msort,
      mobileSortOptions(cols).map(
        (o) => html`<option value="${sortOptionValue(o)}">${o.label}</option>`,
      ),
    );
    msort.value = sortOptionValue(state.sort);
    const rows = filteredRows(state.tab).sort((a, b) =>
      compareRows(a, b, state.sort),
    );
    $("#count").textContent =
      `${rows.length} ${rows.length === 1 ? "resource" : "resources"}`;
    $("#sh-done").textContent = "Show " + $("#count").textContent;
    document
      .querySelectorAll<HTMLTableCellElement>(".res thead th[data-sort]")
      .forEach((th) =>
        th.setAttribute(
          "aria-sort",
          th.dataset.sort === state.sort.key
            ? state.sort.dir === "asc"
              ? "ascending"
              : "descending"
            : "none",
        ),
      );
    setHtml(
      $("#rows"),
      rows.length
        ? rows.map((r) => {
            const selected = picked.has(r.id),
              full = picked.size >= 4 && !selected;
            return html`<tr class="${selected ? "picked" : ""}">
      <td class="ck"><input type="checkbox" id="ck-${r.id}" data-pick="${r.id}" ${selected ? "checked" : ""} ${full ? "disabled" : ""} aria-label="Add to comparison: ${titleOf(r).slice(0, 80)}"></td>
      <td><span class="typelabel t-${r.type}">${typeLabel(r)}</span><br><button type="button" class="ttl" data-open="${r.id}" aria-haspopup="dialog">${htmlTitle(r)}</button><span class="meta">${metaOf(r)}</span></td>
      <td class="spc">${speciesCell(r)}</td>
      <td><span class="areas">${r.areas.map((a) => html`<span class="chip">${catalog.area(a).short}</span>`)}</span></td>
      <td class="yr">${r.year || ""}</td>
      <td class="evcell">${r.evidence ? [evidenceChip(r.evidence), applicationBadges(r.evidence)] : ""}</td>
      <td>${accessCell(r)}</td></tr>`;
          })
        : html`<tr class="empty"><td colspan="7"><strong>No resources match.</strong> Try a shorter search or clear the filters.</td></tr>`,
    );
  }
  function renderChips() {
    const chips = activeFilterChips(state.filters, facets);
    setHtml(
      $("#achips"),
      chips.map(
        (c) =>
          html`<button type="button" class="achip" data-k="${c.key}" data-v="${c.value}" aria-label="Remove filter ${c.label}">${c.label}<span aria-hidden="true">×</span></button>`,
      ),
    );
    $("#facet-toggle").textContent = chips.length
      ? `Filters (${chips.length})`
      : "Filters";
    const hasFilters = chips.length > 0;
    $("#sh-clear").hidden = !hasFilters;
    $("#clear").hidden = !state.query.text && !hasFilters;
  }
  function renderTray() {
    const n = picked.size;
    $("#tray").hidden = !n;
    $("#tray-txt").textContent =
      n < 2 ? "Tick one more to compare" : `${n} of 4 selected`;
    setHtml(
      $("#picks"),
      [...picked.values()].map(
        (r) =>
          html`<span class="pick"><span>${titleOf(r)}</span><button type="button" data-unpick="${r.id}" aria-label="Remove ${titleOf(r).slice(0, 60)} from comparison">×</button></span>`,
      ),
    );
    element(document, "#tray-go", "button").disabled = n < 2;
  }
  function render() {
    renderTabs();
    for (const key of FACET_KEYS) {
      const visible = state.tab.facets.includes(key);
      $("#fs-" + key).hidden = !visible;
      if (visible) renderOptions(key);
    }
    $("#nofilters").hidden = state.tab.facets.length > 0;
    renderChips();
    renderTable();
    renderTray();
    save();
  }

  /* ---------- detail + compare ---------- */
  /* The drawer is a modal dialog: everything behind it is made inert while it is open. */
  let lastFocus: HTMLElement | null = null;
  let openId: string | null = null;
  const BACKDROP = [".skip", ".mast", "#main", ".footer", "#tray"];
  const announce = (msg: string) => {
    const a = $("#announce");
    a.textContent = "";
    window.setTimeout(() => {
      a.textContent = msg;
    }, 50);
  };
  function openDrawer(wide: boolean) {
    $("#drawer").classList.toggle("wide", !!wide);
    $("#drawer").hidden = false;
    $("#scrim").hidden = false;
    document.documentElement.classList.add("modal-open");
    BACKDROP.forEach((sel) => {
      $(sel).inert = true;
    });
    $("#d-body").scrollTop = 0;
    $("#d-close").focus();
  }
  function openItem(id: string) {
    const r = byId.get(id);
    if (!r) return;
    openId = id;
    setHtml(
      $("#d-type"),
      html`<span class="typelabel t-${r.type}">${typeLabel(r)}</span>`,
    );
    setHtml($("#d-body"), detailHtml(r, catalog, state.query, picked.has(id)));
    openDrawer(false);
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  function openCompare() {
    openId = null;
    setHtml($("#d-type"), html`<span class="eyebrow">Compare</span>`);
    setHtml($("#d-body"), comparisonHtml([...picked.values()], catalog));
    openDrawer(true);
  }
  function selectText(el: Element | null) {
    if (!el) return;
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const sl = document.getSelection();
    if (!sl) return;
    sl.removeAllRanges();
    sl.addRange(rg);
  }
  function closeDrawer() {
    $("#drawer").hidden = true;
    $("#scrim").hidden = true;
    document.documentElement.classList.remove("modal-open");
    BACKDROP.forEach((sel) => {
      $(sel).inert = false;
    });
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
    const back =
      lastFocus && document.contains(lastFocus)
        ? lastFocus
        : openId &&
          document.querySelector<HTMLElement>(`#rows [data-open="${openId}"]`);
    (back || query).focus();
    lastFocus = null;
    openId = null;
  }
  function togglePick(id: string) {
    if (!picked.delete(id)) {
      const resource = byId.get(id);
      if (!resource || picked.size >= 4) return;
      picked.set(id, resource);
    }
    renderTable();
    renderTray();
  }

  /* ---------- events ---------- */
  let qTimer: number | undefined;
  query.addEventListener("input", () => {
    window.clearTimeout(qTimer);
    qTimer = window.setTimeout(() => {
      state.query = createQuery(query.value);
      render();
    }, 120);
  });
  function selectTab(tab: Tab) {
    if (state.tab !== tab) {
      state.tab = tab;
      for (const key of FACET_KEYS) {
        if (!tab.facets.includes(key)) state.filters[key].clear();
      }
      // Tabs where every row has evidence open sorted by it.
      if (tab.rows.length > 0 && tab.rows.every((r) => r.evidence))
        state.sort = { key: "evidence", dir: "desc" };
      else if (state.sort.key === "evidence") state.sort = DEFAULT_SORT;
      else state.sort = sortForColumns(state.sort, visibleColumns(tab));
    }
    render();
    $("#tab-" + tab.id).focus();
  }
  $("#tabs").addEventListener("click", (e) => {
    const b = closest(e, ".tab");
    const tab = TABS.find((tab) => tab.id === b?.dataset.type);
    if (tab) selectTab(tab);
  });
  $("#tabs").addEventListener("keydown", (e) => {
    const i = TABS.indexOf(state.tab),
      last = TABS.length - 1;
    const to = {
      ArrowRight: (i + 1) % TABS.length,
      ArrowLeft: (i + last) % TABS.length,
      Home: 0,
      End: last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const tab = TABS[to];
    if (tab) selectTab(tab);
  });
  $("#facets").addEventListener("change", (e) => {
    const i = e.target;
    if (!(i instanceof window.HTMLInputElement)) return;
    const key = i.dataset.key;
    if (!isFacetKey(key)) return;
    const set = state.filters[key];
    if (i.checked) set.add(i.value);
    else set.delete(i.value);
    render();
    [...$("#f-" + key).querySelectorAll<HTMLInputElement>("input")]
      .find((input) => input.value === i.value)
      ?.focus();
  });
  $("#achips").addEventListener("click", (e) => {
    const b = closest(e, ".achip");
    if (!b) return;
    const key = b.dataset.k;
    if (isFacetKey(key) && b.dataset.v !== undefined)
      state.filters[key].delete(b.dataset.v);
    render();
    focusNext("#achips .achip");
  });
  $("#clear").addEventListener("click", () => {
    state.query = createQuery("");
    query.value = "";
    clearFacets();
    render();
    $("#count").focus();
  });
  /* On narrow screens the sidebar becomes a bottom sheet (a modal <dialog>) opened by the Filters button, with the
     live result count on its Show button. The same #facets element moves between the sidebar and the sheet, so its
     listeners and state stay put. Same breakpoint as styles.css. */
  {
    const f = $("#facets"),
      home = $("#dir"),
      sheet = element(document, "#sheet", "dialog"),
      mq = window.matchMedia("(max-width: 880px)");
    const place = () => {
      if (mq.matches) $("#sh-body").append(f);
      else {
        if (sheet.open) sheet.close();
        home.prepend(f);
      }
    };
    mq.addEventListener("change", place);
    place();
    $("#facet-toggle").addEventListener("click", () => {
      $("#sh-body").scrollTop = 0;
      sheet.showModal();
      document.documentElement.classList.add("modal-open");
    });
    sheet.addEventListener("close", () =>
      document.documentElement.classList.remove("modal-open"),
    );
    $("#sh-close").addEventListener("click", () => sheet.close());
    $("#sh-done").addEventListener("click", () => sheet.close());
    // A click on the dialog box itself, not its contents, is a click on the backdrop.
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) sheet.close();
    });
    $("#sh-clear").addEventListener("click", () => {
      clearFacets();
      render();
      $("#sh-done").focus();
    });
  }
  $(".res thead").addEventListener("click", (e) => {
    const th = closest(e, "th[data-sort]");
    if (!th) return;
    const k = th.dataset.sort;
    if (!isSortKey(k)) return;
    state.sort =
      state.sort.key === k
        ? { key: k, dir: state.sort.dir === "asc" ? "desc" : "asc" }
        : { key: k, dir: defaultSortDir(k) };
    renderTable();
    save();
    element(th, "button", "button").focus();
  });
  msort.addEventListener("change", () => {
    const next = mobileSortFor(msort.value);
    if (!next) return;
    state.sort = next;
    renderTable();
    save();
  });
  $("#rows").addEventListener("change", (e) => {
    const c = closest(e, "[data-pick]");
    if (!c?.dataset.pick) return;
    togglePick(c.dataset.pick);
    const again = document.getElementById(c.id);
    if (again) again.focus();
  });
  $("#rows").addEventListener("click", (e) => {
    const b = closest(e, "[data-open]");
    if (b?.dataset.open) {
      lastFocus = b;
      openItem(b.dataset.open);
    }
  });
  $("#d-body").addEventListener("click", (e) => {
    const cp = closest(e, "[data-copy]");
    if (cp?.dataset.copy) {
      const t = cp.dataset.copy,
        email = cp.previousElementSibling;
      const done = () => {
        cp.textContent = "Copied";
        announce("Copied " + t);
        window.setTimeout(() => {
          cp.textContent = "Copy";
        }, 1400);
      };
      const fallback = () => {
        selectText(email);
        announce("Address selected; press Ctrl+C or Command+C to copy");
      };
      try {
        navigator.clipboard.writeText(t).then(done, fallback);
      } catch {
        fallback();
      }
      return;
    }
    const o = closest(e, "[data-open]");
    if (o?.dataset.open) {
      openItem(o.dataset.open);
      return;
    }
    const t = closest(e, "[data-pick-toggle]");
    if (t?.dataset.pickToggle) {
      const id = t.dataset.pickToggle,
        was = picked.has(id);
      togglePick(id);
      t.textContent = compareButtonLabel(picked.has(id));
      t.focus();
      announce(
        picked.has(id)
          ? "Added to comparison"
          : was
            ? "Removed from comparison"
            : "Comparison is full: remove one of the 4 first",
      );
    }
  });
  $("#picks").addEventListener("click", (e) => {
    const b = closest(e, "[data-unpick]");
    if (!b?.dataset.unpick) return;
    togglePick(b.dataset.unpick);
    focusNext("#picks [data-unpick]");
  });
  $("#tray-clear").addEventListener("click", () => {
    picked.clear();
    renderTable();
    renderTray();
    $("#count").focus();
  });
  $("#tray-go").addEventListener("click", () => {
    lastFocus = $("#tray-go");
    openCompare();
  });
  $("#d-close").addEventListener("click", closeDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#drawer").hidden) closeDrawer();
    if (e.key === "Tab" && !$("#drawer").hidden) {
      const f = [
        ...$("#drawer").querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
        e.preventDefault();
        f[0]?.focus();
      }
    }
  });
  /* Theme: follow the OS unless the reader (or the host page) has set data-theme on <html>. */
  const root = document.documentElement,
    darkMQ = window.matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => {
    const t = root.getAttribute("data-theme");
    return t === "dark" || (t !== "light" && darkMQ.matches);
  };
  const syncThemeBtn = () =>
    $("#theme").setAttribute("aria-pressed", String(isDark()));
  $("#theme").addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage unavailable */
    }
  });
  darkMQ.addEventListener("change", syncThemeBtn);
  const themeObserver = new MutationObserver(syncThemeBtn);
  themeObserver.observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  syncThemeBtn();
  const fromHash = () => {
    const id = location.hash.slice(1);
    if (id) openItem(id);
    else if (!$("#drawer").hidden) closeDrawer();
  };
  window.addEventListener("hashchange", fromHash);
  render();
  fromHash();
}
