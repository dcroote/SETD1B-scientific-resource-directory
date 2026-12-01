import { SPECIES_ORDER, type Catalog } from "./catalog.ts";
import { comparisonHtml } from "./comparison.ts";
import { detailHtml } from "./details.ts";
import { evaluateEvidence } from "./evidence.ts";
import {
  applicationBadges,
  evidenceChip,
  ACCESS,
  TYPE_LABEL,
  accessFor,
  esc,
  titleOf,
  isReagent,
  isReview,
  shortCitation,
  type DirectoryRow,
} from "./presentation.ts";
import { createQuery, searchText, type Query } from "./search.ts";
import type { Paper, ReagentClass, Resource } from "./types.ts";
import { element } from "./dom.ts";

type FacetKey = "areas" | "access" | "sp" | "ev" | "rtype";
const facetKeys: readonly FacetKey[] = ["areas", "access", "sp", "ev", "rtype"];
const reagentClasses = {
  antibody: "Antibodies",
  rnai: "Knockdown (RNAi)",
  crispr: "CRISPR",
  expr: "Expression constructs",
  qpcr: "qPCR primers",
  insitu: "In situ probes",
  other: "Control lysates",
} satisfies Record<ReagentClass | "antibody", string>;
const sortValues = {
  az: (r: DirectoryRow) => titleOf(r).toLowerCase(),
  species: (r: DirectoryRow) => r.species.join(", ") || "~",
  year: (r: DirectoryRow) => r.year ?? 0,
  access: (r: DirectoryRow) => accessFor(r)?.rank ?? 9,
  evidence: ({ evidence }: DirectoryRow) =>
    evidence
      ? evidence.score * 1000 + evidence.cites + evidence.uses.length * 5
      : -1,
};
type SortKey = keyof typeof sortValues;
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}
function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && Object.hasOwn(sortValues, value);
}
function isSort(value: unknown): value is Sort {
  return (
    typeof value === "object" &&
    value !== null &&
    "key" in value &&
    isSortKey(value.key) &&
    "dir" in value &&
    (value.dir === "asc" || value.dir === "desc")
  );
}
export function startDirectory(catalog: Catalog, document: Document) {
  const window = document.defaultView;
  if (!window) throw new Error("Directory needs a document with a window");
  const { location, history, navigator, MutationObserver } = window;
  const { AREAS, citation, uncurated, asOf } = catalog;
  const $ = (selector: string) => element(document, selector);
  const query = element(document, "#q", "input");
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
  const htmlTitle = (r: Resource) =>
    r.type === "model"
      ? r.name
      : r.type === "antibody"
        ? `${esc(r.brand)} anti-${esc(r.target || "SETD1B")} <span class="mono">${esc(r.name)}</span>`
        : state.query.highlight(titleOf(r));
  const EVLEVELS = [
    { id: "3", name: "Strong: verified knockout/knockdown or 2+ labs" },
    { id: "2", name: "Verified use in a paper" },
    { id: "1", name: "Reported or cited, not verified" },
    { id: "0", name: "No published use found" },
  ];
  const SPECIES = [...new Set(catalog.all.flatMap((r) => r.species))]
    .sort((a, b) => SPECIES_ORDER.indexOf(a) - SPECIES_ORDER.indexOf(b))
    .map((x) => ({ id: x, name: x }));
  const spNote = (r: Resource) =>
    r.type === "antibody" ? "reactivity" : isReview(r) ? "covered" : "";
  const speciesCell = (r: Resource) =>
    !r.species.length
      ? ""
      : `<span class="spl">${r.species.map(esc).join(", ")}</span>${spNote(r) ? `<span class="spn">${spNote(r)}</span>` : ""}`;
  const all: DirectoryRow[] = catalog.all.map((r) => ({
    ...r,
    evidence: evaluateEvidence(r),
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
  const FACETS: Record<
    FacetKey,
    {
      options: readonly { id: string; name: string }[];
      values: (r: DirectoryRow) => string[];
    }
  > = {
    areas: { options: AREAS, values: (r) => r.areas },
    access: {
      options: ACCESS,
      values: (r) => {
        const access = accessFor(r);
        return access ? [access.id] : [];
      },
    },
    sp: { options: SPECIES, values: (r) => r.species },
    ev: {
      options: EVLEVELS,
      values: (r) => (r.evidence ? [String(r.evidence.score)] : []),
    },
    rtype: {
      options: Object.entries(reagentClasses).map(([id, name]) => ({
        id,
        name,
      })),
      values: (r) =>
        r.type === "antibody"
          ? ["antibody"]
          : r.type === "reagent"
            ? [r.rclass]
            : [],
    },
  };
  // A filter applies when every row has a value and at least one choice narrows the tab.
  function facetApplies(
    rows: DirectoryRow[],
    valuesOf: (r: DirectoryRow) => string[],
  ) {
    const valuesByRow = rows.map(valuesOf);
    if (valuesByRow.some((values) => !values.length)) return false;
    const choices = new Set(valuesByRow.flat());
    return [...choices].some((choice) =>
      valuesByRow.some((values) => !values.includes(choice)),
    );
  }
  const tabDefinitions: {
    id: string;
    name: string;
    matches?: (r: DirectoryRow) => boolean;
  }[] = [
    { id: "all", name: "All", matches: () => true },
    { id: "paper", name: "Papers" },
    { id: "model", name: "Models" },
    { id: "dataset", name: "Datasets" },
    { id: "reagents", name: "Reagents", matches: isReagent },
    {
      id: "refs",
      name: "References",
      matches: (r) => r.type === "reference",
    },
    { id: "tool", name: "Tools" },
    { id: "service", name: "Services" },
    { id: "gap", name: "Open needs" },
  ];
  const TABS: Tab[] = tabDefinitions.map(
    ({ id, name, matches = (r: DirectoryRow) => r.type === id }) => {
      const rows = all.filter(matches);
      const facets = facetKeys.filter((key) =>
        facetApplies(rows, FACETS[key].values),
      );
      return { id, name, rows, facets };
    },
  );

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
    sort: { key: "year", dir: "desc" },
  };
  try {
    const s: unknown = JSON.parse(
      window.localStorage.getItem("hub-state") || "null",
    );
    if (s && typeof s === "object" && "sort" in s && isSort(s.sort))
      state.sort = s.sort;
  } catch {
    /* storage unavailable */
  }
  const save = () => {
    try {
      window.localStorage.setItem(
        "hub-state",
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
          FACETS[key].values(r).some((value) => state.filters[key].has(value)),
        ),
    );
  }
  function clearFacets() {
    for (const selected of Object.values(state.filters)) selected.clear();
  }
  function authorLine(r: Paper) {
    const a = r.authors;
    if (!a.length) return esc(r.au);
    let out =
      a.length <= 3
        ? state.query.highlight(a.join(", "))
        : `${state.query.highlight(a[0] ?? r.au)}, …, ${state.query.highlight(a.at(-1) ?? r.au)} <span class="mono">(${a.length} authors)</span>`;
    if (a.length > 3) {
      const extra = a.slice(1, -1).filter(state.query.matchesName);
      if (extra.length)
        out += ` · also ${extra.slice(0, 3).map(state.query.highlight).join(", ")}`;
    }
    return out;
  }
  function refAuthorHit(r: Resource) {
    if (!state.query.text || !r.refs.length) return "";
    const names = [
      ...new Set(r.refs.flatMap((p) => citation(p).authors)),
    ].filter(state.query.matchesName);
    return names.length
      ? ` · author match: ${names.slice(0, 3).map(state.query.highlight).join(", ")}`
      : "";
  }

  /* ---------- facets, tabs, table ---------- */
  function renderTabs() {
    $("#tabs").innerHTML = TABS.map((t) => {
      const gap = t.id === "gap" ? " gap" : "";
      return `<button type="button" class="tab${gap}" role="tab" id="tab-${t.id}" aria-selected="${state.tab === t}" aria-controls="panel" tabindex="${state.tab === t ? 0 : -1}" data-type="${t.id}"><span class="lbl">${t.name}</span> <span class="n">${filteredRows(t).length}</span></button>`;
    }).join("");
    $("#panel").setAttribute("aria-labelledby", "tab-" + state.tab.id);
  }
  function renderOptions(key: FacetKey) {
    const { options, values } = FACETS[key];
    const selected = state.filters[key];
    const available = new Set(state.tab.rows.flatMap(values));
    const matching = filteredRows(state.tab, key);
    $("#f-" + key).innerHTML = options
      .filter((it) => selected.has(it.id) || available.has(it.id))
      .map((it) => {
        const n = matching.filter((r) => values(r).includes(it.id)).length;
        const id = `f-${key}-${it.id}`;
        return `<label class="opt${n ? "" : " zero"}" for="${id}"><input type="checkbox" id="${id}" data-key="${key}" value="${it.id}" ${selected.has(it.id) ? "checked" : ""}>${esc(it.name)}<span class="n">${n}</span></label>`;
      })
      .join("");
  }
  function metaOf(r: DirectoryRow) {
    if (r.type === "paper")
      return `${authorLine(r)} · <i>${esc(r.jr)}</i> · <span class="mono">${r.pmid === null ? "DOI " + esc(r.doi) : "PMID " + r.pmid}</span>${r.lang ? " · in " + r.lang : ""}${r.nrep ? " · " + state.query.highlight(r.nrep) : ""}`;
    if (r.type === "model")
      return `${esc(r.what)}${r.refs.length ? " · described in " + r.refs.map(citation).map(shortCitation).join(", ") : ""}${refAuthorHit(r)}`;
    if (r.type === "antibody")
      return [
        r.target ? "Histone mark" : esc(r.host),
        r.apps ? "vendor-listed " + esc(r.apps) : "",
        r.react && !r.target ? "reacts with " + esc(r.react) : "",
        r.usedIn ? "used in " + esc(r.usedIn) : "",
      ]
        .filter(Boolean)
        .join(" · ");
    if (
      r.type === "dataset" ||
      r.type === "reagent" ||
      r.type === "service" ||
      r.type === "tool"
    )
      return state.query.highlight(r.what || "");
    return esc(r.what || "");
  }
  function accessCell(r: Resource) {
    const A = accessFor(r);
    let out = A ? `<span class="pill ${A.pill}">${A.short}</span>` : "";
    if (r.type === "model" && r.confirm)
      out += '<span class="pill confirm">Confirm</span>';
    if (r.type === "paper" && r.alias)
      out += `<span class="pill confirm mono" title="Indexed under the older gene name">${r.alias}</span>`;
    return `<span class="stack">${out}</span>`;
  }
  function sorted(rows: DirectoryRow[]) {
    const { key, dir } = state.sort,
      k = dir === "asc" ? 1 : -1;
    const v = sortValues[key];
    return rows.sort((a, b) => {
      const x = v(a),
        y = v(b);
      return (x < y ? -1 : x > y ? 1 : 0) * k || (b.year || 0) - (a.year || 0);
    });
  }
  function renderTable() {
    const showSp = state.tab.facets.includes("sp"); // column shows where the Species filter does
    const showEv = state.tab.rows.some((r) => r.evidence); // evidence key and column only where something has evidence
    $("table.res").classList.toggle("noev", !showEv);
    $(".evlegend").hidden = !showEv;
    $("table.res").classList.toggle("nosp", !showSp);
    const rows = sorted(filteredRows(state.tab));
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
    $("#rows").innerHTML = rows.length
      ? rows
          .map((r) => {
            const selected = picked.has(r.id),
              full = picked.size >= 4 && !selected;
            return `<tr class="${selected ? "picked" : ""}">
      <td class="ck"><input type="checkbox" id="ck-${r.id}" data-pick="${r.id}" ${selected ? "checked" : ""} ${full ? "disabled" : ""} aria-label="Add to comparison: ${esc(titleOf(r).slice(0, 80))}"></td>
      <td><span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}${r.type === "paper" && r.kind ? " · " + esc(r.kind) : ""}</span><br><button type="button" class="ttl" data-open="${r.id}" aria-haspopup="dialog">${htmlTitle(r)}</button><span class="meta">${metaOf(r)}</span></td>
      <td class="spc">${speciesCell(r)}</td>
      <td><span class="areas">${r.areas.map((a) => `<span class="chip">${catalog.area(a).short}</span>`).join("")}</span></td>
      <td class="yr">${r.year || ""}</td>
      <td class="evcell">${r.evidence ? evidenceChip(r.evidence) + applicationBadges(r.evidence) : ""}</td>
      <td>${accessCell(r)}</td></tr>`;
          })
          .join("")
      : '<tr class="empty"><td colspan="7"><strong>No resources match.</strong> Try a shorter search or clear the filters.</td></tr>';
    $("#uncurated").innerHTML =
      `The ${uncurated.cancer} SETD1B cancer papers are not listed here as literature — they fall outside this directory’s focus — but SETD1B reagents and cell lines mined from the ones with readable full text have been added to Reagents and Models. ${uncurated.other} further papers mention SETD1B only in passing, out of ${uncurated.totalPubmed} PubMed results. <a href="https://pubmed.ncbi.nlm.nih.gov/?term=SETD1B" target="_blank" rel="noopener">See all on PubMed</a>.`;
  }
  function renderChips() {
    const chips = [...state.filters.areas].map((a) => ({
      label: catalog.area(a).name,
      k: "area",
      v: a,
    }));
    $("#achips").innerHTML = chips
      .map(
        (c) =>
          `<button type="button" class="achip" data-k="${c.k}" data-v="${c.v || ""}" aria-label="Remove filter ${esc(c.label)}">${esc(c.label)}<span aria-hidden="true">×</span></button>`,
      )
      .join("");
    const hasFilters = Object.values(state.filters).some(
      (selected) => selected.size,
    );
    $("#sh-clear").hidden = !hasFilters;
    $("#clear").hidden = !state.query.text && !hasFilters;
  }
  function renderTray() {
    const n = picked.size;
    $("#tray").hidden = !n;
    $("#tray-txt").textContent =
      n < 2 ? "Tick one more to compare" : `${n} of 4 selected`;
    $("#picks").innerHTML = [...picked.values()]
      .map((r) => {
        return `<span class="pick"><span>${esc(titleOf(r))}</span><button type="button" data-unpick="${r.id}" aria-label="Remove ${esc(titleOf(r).slice(0, 60))} from comparison">×</button></span>`;
      })
      .join("");
    element(document, "#tray-go", "button").disabled = n < 2;
  }
  function render() {
    renderTabs();
    for (const key of facetKeys) {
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
    $("#d-type").innerHTML =
      `<span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span>`;
    $("#d-body").innerHTML = detailHtml(
      r,
      catalog,
      state.query,
      picked.has(id),
    );
    openDrawer(false);
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  function openCompare() {
    openId = null;
    $("#d-type").innerHTML = '<span class="eyebrow">Compare</span>';
    $("#d-body").innerHTML = comparisonHtml([...picked.values()], catalog);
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
      for (const key of facetKeys) {
        if (!tab.facets.includes(key)) state.filters[key].clear();
      }
      if (tab.id === "reagents" || tab.id === "model")
        state.sort = { key: "evidence", dir: "desc" };
      else if (state.sort.key === "evidence")
        state.sort = { key: "year", dir: "desc" };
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
    const key = facetKeys.find((key) => key === i.dataset.key);
    if (!key) return;
    const set = state.filters[key];
    if (i.checked) set.add(i.value);
    else set.delete(i.value);
    const id = i.id;
    render();
    const again = document.getElementById(id);
    if (again) again.focus();
  });
  $("#achips").addEventListener("click", (e) => {
    const b = closest(e, ".achip");
    if (!b) return;
    if (b.dataset.k === "area" && b.dataset.v !== undefined)
      state.filters.areas.delete(b.dataset.v);
    render();
    const next = document.querySelector<HTMLElement>("#achips .achip");
    (next || $("#count")).focus();
  });
  $("#clear").addEventListener("click", () => {
    state.query = createQuery("");
    query.value = "";
    clearFacets();
    render();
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
        : { key: k, dir: k === "year" ? "desc" : "asc" };
    renderTable();
    save();
    element(th, "button", "button").focus();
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
      openItem(id);
      $("#d-body [data-pick-toggle]").focus();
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
    if (b?.dataset.unpick) togglePick(b.dataset.unpick);
  });
  $("#tray-clear").addEventListener("click", () => {
    picked.clear();
    renderTable();
    renderTray();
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
      window.localStorage.setItem("setd1b-theme", next);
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
  };
  window.addEventListener("hashchange", fromHash);
  render();
  fromHash();
}
