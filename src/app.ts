import type { Catalog } from "./catalog.ts";
import { SPECIES_ORDER } from "./catalog.ts";
import type { CitationId, Contact, Paper, Resource } from "./types.ts";
import { element } from "./dom.ts";

type FacetKey = "areas" | "access" | "sp" | "ev" | "rtype";
const facetKeys: readonly FacetKey[] = ["areas", "access", "sp", "ev", "rtype"];
type SortKey = "az" | "species" | "year" | "evidence" | "access";
interface Sort {
  key: SortKey;
  dir: "asc" | "desc";
}
function isSortKey(value: unknown): value is SortKey {
  return (
    value === "az" ||
    value === "species" ||
    value === "year" ||
    value === "evidence" ||
    value === "access"
  );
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
  const { AREAS, GROUPS, citation, uncurated, asOf } = catalog;
  const $ = (selector: string) => element(document, selector);
  const query = element(document, "#q", "input");
  const closest = (event: Event, selector: string) => {
    const target = event.target;
    const control =
      target instanceof window.Element ? target.closest(selector) : null;
    return control instanceof window.HTMLElement ? control : null;
  };
  const escapes: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  const esc = (s: string | number) =>
    String(s).replace(/[&<>"']/g, (c) => escapes[c] ?? c);
  const strip = (s: string | number) => String(s).replace(/<[^>]+>/g, "");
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
  const APPS = ["WB", "IHC", "IF", "IP", "ChIP", "ELISA"];

  const TYPE_LABEL = {
    paper: "Paper",
    model: "Model",
    dataset: "Dataset",
    antibody: "Antibody",
    reagent: "Reagent",
    reference: "Reference",
    tool: "Tool",
    service: "Service",
    org: "Partner",
    gap: "Open need",
  };
  const ACCESS = [
    {
      id: "repository",
      name: "Order from a repository",
      pill: "repo",
      short: "Repository",
      rank: 0,
    },
    {
      id: "vendor",
      name: "Buy from a vendor",
      pill: "vendor",
      short: "Vendor",
      rank: 1,
    },
    { id: "open", name: "Open online", pill: "open", short: "Open", rank: 2 },
    {
      id: "clinician",
      name: "Ordered by a clinician",
      pill: "vendor",
      short: "Via clinician",
      rank: 3,
    },
    {
      id: "authors",
      name: "Ask the authors",
      pill: "authors",
      short: "Ask authors",
      rank: 4,
    },
  ];
  const accessOf = (r: Resource) =>
    r.type === "paper" ? "open" : r.type === "gap" ? null : r.access;
  const areaShort = (id: string) => AREAS.find((a) => a.id === id)?.short || id;
  const areaName = (id: string) => AREAS.find((a) => a.id === id)?.name || id;
  const titleOf = (r: Resource) =>
    r.type === "paper"
      ? r.title
      : r.type === "antibody"
        ? `${r.brand} anti-${r.target || "SETD1B"} ${r.name}`
        : strip(r.name);
  const idOf = (r: Paper) =>
    r.pmid ? `PMID ${r.pmid}` : `DOI ${esc(r.doi || "")}`;
  const htmlTitle = (r: Resource) =>
    r.type === "model"
      ? r.name
      : r.type === "antibody"
        ? `${esc(r.brand)} anti-${esc(r.target || "SETD1B")} <span class="mono">${esc(r.name)}</span>`
        : hl(titleOf(r));
  const isReagent = (r: Resource) =>
    r.type === "antibody" || r.type === "reagent";
  const isTool = (r: Resource) => isReagent(r) || r.type === "model";
  const EVLEVELS = [
    { id: "3", name: "Strong: verified knockout/knockdown or 2+ labs" },
    { id: "2", name: "Verified use in a paper" },
    { id: "1", name: "Reported or cited, not verified" },
    { id: "0", name: "No published use found" },
  ];
  const STATUS = {
    verified: { label: "Verified in full text", cls: "st-ok" },
    partial: { label: "Experiment seen; antibody not named", cls: "st-mid" },
    listed: { label: "From a citation list; not checked", cls: "st-mid" },
    unchecked: { label: "Not checked: full text unreachable", cls: "st-no" },
    abstract: { label: "Conference abstract; no paper", cls: "st-mid" },
  };
  const STORDER = {
    verified: 0,
    partial: 1,
    abstract: 2,
    listed: 2,
    unchecked: 3,
  };
  function computeEvidence(r: Resource) {
    if (!isTool(r)) return null;
    const uses = (r.uses || [])
      .slice()
      .sort((a, b) => STORDER[a.status] - STORDER[b.status]);
    const vu = uses.filter((u) => u.status === "verified" && !u.flag);
    const labs = new Set(
        vu.map((u) => u.lab).filter((lab): lab is string => Boolean(lab)),
      ),
      ko = vu.some((u) => u.ko),
      cites = r.citeab || 0;
    let score, label;
    if (ko) {
      score = 3;
      label = "Strongly validated";
    } else if (labs.size >= 2) {
      score = 3;
      label = `Verified use by ${labs.size} labs`;
    } else if (vu.length) {
      score = 2;
      label = vu.length === 1 ? "1 verified use" : `${vu.length} verified uses`;
    } else if (uses.length) {
      score = 1;
      label = uses.every((u) => u.status === "abstract")
        ? "Abstract only"
        : "Reported only";
    } else if (cites) {
      score = 1;
      label = "Cited, unchecked";
    } else {
      score = 0;
      label = "No published use";
    }
    return { score, label, uses, vu, labs, ko, cites };
  }
  function evChip(r: Row, withCites = true) {
    const e = r.evidence;
    if (!e) return "";
    const extra =
      withCites && e.cites
        ? `<span class="evn">${e.vu.length ? e.vu.length + "/" + e.cites + " verified" : e.cites + " citations"}</span>`
        : "";
    return `<span class="ev ev${e.score}"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(e.label)}</span>${extra}</span>`;
  }
  const appTokens = (s: string | undefined) =>
    String(s || "")
      .replace(/-seq/g, "")
      .split(/[^A-Za-z]+/)
      .filter(Boolean);
  function appBadges(r: Resource) {
    if (r.type !== "antibody") return "";
    const uses = r.uses || [];
    const hit = (a: string, want: boolean) =>
      uses.some(
        (u) =>
          (want ? u.status === "verified" : u.status !== "verified") &&
          !u.flag &&
          appTokens(u.app).includes(a),
      );
    const ver = APPS.filter((a) => hit(a, true)),
      rep = APPS.filter((a) => !ver.includes(a) && hit(a, false));
    if (!ver.length && !rep.length) return "";
    return `<span class="apps">${ver.map((a) => `<span class="app ok" title="Published use in a paper: ${a}">${a}</span>`).join("")}${rep.map((a) => `<span class="app" title="Reported, not verified: ${a}">${a}</span>`).join("")}</span>`;
  }
  type Row = Resource & {
    evidence: ReturnType<typeof computeEvidence>;
    searchText: string;
  };
  const SPECIES = [...new Set(catalog.all.flatMap((r) => r.species))]
    .sort((a, b) => SPECIES_ORDER.indexOf(a) - SPECIES_ORDER.indexOf(b))
    .map((x) => ({ id: x, name: x }));
  const isReview = (r: Resource) => r.type === "paper" && r.kind === "Review";
  const spNote = (r: Resource) =>
    r.type === "antibody" ? "reactivity" : isReview(r) ? "covered" : "";
  const speciesCell = (r: Resource) =>
    !r.species.length
      ? ""
      : `<span class="spl">${r.species.map(esc).join(", ")}</span>${spNote(r) ? `<span class="spn">${spNote(r)}</span>` : ""}`;
  const all: Row[] = catalog.all.map((r) => ({
    ...r,
    evidence: computeEvidence(r),
    searchText: [
      r.species.join(" "),
      titleOf(r),
      r.plain,
      r.au,
      r.doi,
      r.inst,
      r.nrep,
      r.data,
      r.notes,
      r.holder,
      r.target,
      r.usedIn,
      r.citedBy,
      (r.variants || []).join(" "),
      (r.contacts || []).flat().join(" "),
      (r.authors || []).join(" "),
      r.refs.map((p) => citation(p).authors.join(" ")).join(" "),
      r.jr,
      r.pmid,
      r.year,
      r.what,
      r.where,
      r.brand,
      r.apps,
      r.react,
      r.kind,
      r.alias,
      r.note,
      r.areas.map(areaName).join(" "),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));

  const RTYPES = [
    { id: "antibody", name: "Antibodies" },
    { id: "rnai", name: "Knockdown (RNAi)" },
    { id: "crispr", name: "CRISPR" },
    { id: "expr", name: "Expression constructs" },
    { id: "qpcr", name: "qPCR primers" },
    { id: "insitu", name: "In situ probes" },
    { id: "other", name: "Control lysates" },
  ];
  interface Tab {
    id: string;
    name: string;
    rows: Row[];
    facets: FacetKey[];
  }
  const FACETS: Record<
    FacetKey,
    {
      options: readonly { id: string; name: string }[];
      values: (r: Row) => string[];
    }
  > = {
    areas: { options: AREAS, values: (r) => r.areas },
    access: {
      options: ACCESS,
      values: (r) =>
        [accessOf(r)].filter((value) => value !== null && value !== undefined),
    },
    sp: { options: SPECIES, values: (r) => r.species },
    ev: {
      options: EVLEVELS,
      values: (r) => (r.evidence ? [String(r.evidence.score)] : []),
    },
    rtype: {
      options: RTYPES,
      values: (r) => (isReagent(r) ? [r.rclass || r.type] : []),
    },
  };
  // A filter applies when every row has a value and at least one choice narrows the tab.
  function facetApplies(rows: Row[], valuesOf: (r: Row) => string[]) {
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
    matches?: (r: Row) => boolean;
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
    ({ id, name, matches = (r: Row) => r.type === id }) => {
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
    q: string;
    terms: string[];
    tab: Tab;
    filters: Record<FacetKey, Set<string>>;
    sort: Sort;
    pick: string[];
  } = {
    q: "",
    terms: [],
    tab: initialTab,
    filters: {
      areas: new Set(),
      access: new Set(),
      sp: new Set(),
      ev: new Set(),
      rtype: new Set(),
    },
    sort: { key: "year", dir: "desc" },
    pick: [],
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
        state.terms.every((term) => r.searchText.includes(term)) &&
        active.every((key) =>
          FACETS[key].values(r).some((value) => state.filters[key].has(value)),
        ),
    );
  }
  function clearFacets() {
    for (const selected of Object.values(state.filters)) selected.clear();
  }
  function hl(text: string) {
    const t = esc(text);
    if (!state.q) return t;
    const terms = state.q
      .split(/\s+/)
      .filter((x) => x.length > 1)
      .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return terms.length
      ? t.replace(
          new RegExp("(" + terms.join("|") + ")", "gi"),
          "<mark>$1</mark>",
        )
      : t;
  }

  const qTerms = () =>
    state.q
      .toLowerCase()
      .split(/\s+/)
      .filter((x) => x.length > 1);
  function authorLine(r: Paper) {
    const a = r.authors;
    if (!a.length) return esc(r.au);
    let out =
      a.length <= 3
        ? hl(a.join(", "))
        : `${hl(a[0] ?? r.au)}, …, ${hl(a.at(-1) ?? r.au)} <span class="mono">(${a.length} authors)</span>`;
    const t = qTerms();
    if (t.length && a.length > 3) {
      const extra = a
        .slice(1, -1)
        .filter((n) => t.some((x) => n.toLowerCase().includes(x)));
      if (extra.length)
        out += ` · also ${extra.slice(0, 3).map(hl).join(", ")}`;
    }
    return out;
  }
  function refAuthorHit(r: Resource) {
    const t = qTerms();
    if (!t.length || !r.refs.length) return "";
    const names = [
      ...new Set(r.refs.flatMap((p) => citation(p).authors)),
    ].filter((n) => t.some((x) => n.toLowerCase().includes(x)));
    return names.length
      ? ` · author match: ${names.slice(0, 3).map(hl).join(", ")}`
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
  function shortCitation(id: CitationId) {
    const { au, year } = citation(id);
    return esc(au.split(" ", 1)[0] ?? au) + " " + year;
  }
  function metaOf(r: Row) {
    if (r.type === "paper")
      return `${authorLine(r)} · <i>${esc(r.jr)}</i> · <span class="mono">${idOf(r)}</span>${r.lang ? " · in " + r.lang : ""}${r.nrep ? " · " + hl(r.nrep) : ""}`;
    if (r.type === "model")
      return `${esc(r.what)}${r.refs.length ? " · described in " + r.refs.map(shortCitation).join(", ") : ""}${refAuthorHit(r)}`;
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
      return hl(r.what || "");
    return esc(r.what || "");
  }
  function accessCell(r: Resource) {
    const A = ACCESS.find((x) => x.id === accessOf(r));
    let out = A ? `<span class="pill ${A.pill}">${A.short}</span>` : "";
    if (r.confirm) out += '<span class="pill confirm">Confirm</span>';
    if (r.alias)
      out += `<span class="pill confirm mono" title="Indexed under the older gene name">${r.alias}</span>`;
    return `<span class="stack">${out}</span>`;
  }
  function sorted(rows: Row[]) {
    const { key, dir } = state.sort,
      k = dir === "asc" ? 1 : -1;
    const v = (r: Row) =>
      key === "species"
        ? r.species.join(", ") || "~"
        : key === "evidence"
          ? r.evidence
            ? r.evidence.score * 1000 +
              r.evidence.cites +
              r.evidence.uses.length * 5
            : -1
          : key === "year"
            ? r.year || 0
            : key === "access"
              ? (ACCESS.find((x) => x.id === accessOf(r)) || { rank: 9 }).rank
              : titleOf(r).toLowerCase();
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
            const picked = state.pick.includes(r.id),
              full = state.pick.length >= 4 && !picked;
            return `<tr class="${picked ? "picked" : ""}">
      <td class="ck"><input type="checkbox" id="ck-${r.id}" data-pick="${r.id}" ${picked ? "checked" : ""} ${full ? "disabled" : ""} aria-label="Add to comparison: ${esc(titleOf(r).slice(0, 80))}"></td>
      <td><span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}${r.kind ? " · " + esc(r.kind) : ""}</span><br><button type="button" class="ttl" data-open="${r.id}" aria-haspopup="dialog">${htmlTitle(r)}</button><span class="meta">${metaOf(r)}</span></td>
      <td class="spc">${speciesCell(r)}</td>
      <td><span class="areas">${r.areas.map((a) => `<span class="chip">${areaShort(a)}</span>`).join("")}</span></td>
      <td class="yr">${r.year || ""}</td>
      <td class="evcell">${evChip(r)}${appBadges(r)}</td>
      <td>${accessCell(r)}</td></tr>`;
          })
          .join("")
      : '<tr class="empty"><td colspan="7"><strong>No resources match.</strong> Try a shorter search or clear the filters.</td></tr>';
    $("#uncurated").innerHTML =
      `The ${uncurated.cancer} SETD1B cancer papers are not listed here as literature — they fall outside this directory’s focus — but SETD1B reagents and cell lines mined from the ones with readable full text have been added to Reagents and Models. ${uncurated.other} further papers mention SETD1B only in passing, out of ${uncurated.totalPubmed} PubMed results. <a href="https://pubmed.ncbi.nlm.nih.gov/?term=SETD1B" target="_blank" rel="noopener">See all on PubMed</a>.`;
  }
  function renderChips() {
    const chips = [...state.filters.areas].map((a) => ({
      label: areaName(a),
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
    $("#clear").hidden = !state.q && !hasFilters;
  }
  function pickedResource(id: string): Row {
    const resource = all.find((r) => r.id === id);
    if (!resource) throw new Error("Unknown comparison resource: " + id);
    return resource;
  }
  function renderTray() {
    const n = state.pick.length;
    $("#tray").hidden = !n;
    $("#tray-txt").textContent =
      n < 2 ? "Tick one more to compare" : `${n} of 4 selected`;
    $("#picks").innerHTML = state.pick
      .map((id) => {
        const r = pickedResource(id);
        return `<span class="pick"><span>${esc(titleOf(r))}</span><button type="button" data-unpick="${id}" aria-label="Remove ${esc(titleOf(r).slice(0, 60))} from comparison">×</button></span>`;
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
  function related(r: Row) {
    const refs = new Set(
      r.type === "paper" ? [r.pmid, r.doi].filter(Boolean) : r.refs,
    );
    const linked = all.filter(
      (x) =>
        x !== r &&
        ((x.type === "paper" &&
          (refs.has(x.pmid) || (x.doi && refs.has(x.doi)))) ||
          x.refs.some((p) => refs.has(p))),
    );
    const same = all.filter(
      (x) =>
        x !== r &&
        !linked.includes(x) &&
        x.type !== "paper" &&
        x.areas.some((a) => r.areas.includes(a)),
    );
    return { linked, same: same.slice(0, 6) };
  }
  const relList = (items: Row[]) =>
    `<ul>${items.map((x) => `<li><button type="button" data-open="${x.id}"><span class="typelabel t-${x.type}">${TYPE_LABEL[x.type]}</span><span class="rt">${x.type === "model" ? x.name : esc(titleOf(x))}</span></button></li>`).join("")}</ul>`;
  function fullAuthors(r: Paper) {
    const a = r.authors;
    if (!a.length) return "No authors listed";
    if (a.length <= 12) return a.map(hl).join(", ");
    return `${a.slice(0, 8).map(hl).join(", ")}, … ${hl(a.at(-1) ?? "")}<details class="more"><summary>Show all ${a.length} authors</summary><p>${a.map(hl).join(", ")}</p></details>`;
  }
  function contactList(cs: Contact[]) {
    return `<span class="contacts">${cs.map(([n, e]) => `<span class="contact"><span>${esc(n)}</span> <span class="mono email">${esc(e)}</span><button type="button" class="copy" data-copy="${esc(e)}" aria-label="Copy ${esc(e)}">Copy</button></span>`).join("")}</span>`;
  }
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
  function detailFacts(r: Row) {
    const facts: [label: string, value: string | number][] = [];
    if (r.type === "paper") {
      const lastAuthor = r.authors.at(-1);
      facts.push(
        ["Authors", fullAuthors(r)],
        [
          "Last author",
          r.authors.length > 1 && lastAuthor ? hl(lastAuthor) : "—",
        ],
        ["Journal", `<i>${esc(r.jr)}</i>`],
        ["Year", r.year],
        [
          r.pmid === null ? "DOI" : "PMID",
          `<span class="mono">${esc(r.pmid ?? r.doi)}</span>`,
        ],
        ["Study type", esc(r.kind || GROUPS[r.group])],
      );
      if (r.nrep) facts.push(["Individuals reported", hl(r.nrep)]);
      if (r.inst) facts.push(["Institution", esc(r.inst)]);
      if (r.contacts)
        facts.push(["Corresponding author", contactList(r.contacts)]);
      if (r.variants)
        facts.push([
          "Variants as published",
          `<ul class="vlist">${r.variants.map((v) => `<li>${hl(v)}</li>`).join("")}</ul>`,
        ]);
      if (r.data) facts.push(["Data availability", hl(r.data)]);
      if (r.notes) facts.push(["Notes", hl(r.notes)]);
      if (r.citedBy) facts.push(["Found via", "Cited in " + esc(r.citedBy)]);
      if (r.lang) facts.push(["Language", r.lang]);
      if (r.alias)
        facts.push([
          "Indexed as",
          `<span class="mono">${r.alias}</span> (older gene name)`,
        ]);
      if (r.species.length)
        facts.push([
          isReview(r) ? "Species covered" : "Species studied",
          r.species.map(esc).join(", "),
        ]);
      facts.push([
        "Curation",
        r.fulltext === true
          ? "Full text reviewed"
          : r.fulltext === "partial"
            ? "Full text partly readable"
            : "Title and abstract only",
      ]);
    } else if (r.type === "model") {
      facts.push(["What it is", esc(r.what)], ["Organism", esc(r.organism)]);
      if (r.refs.length) {
        const authors = r.refs
          .flatMap((id) => citation(id).authors.slice(-1))
          .filter(Boolean);
        facts.push([
          "Senior authors",
          [...new Set(authors)].map(hl).join(", "),
        ]);
      }
      if (r.access === "repository")
        facts.push(["Allele", `<span class="mono">${esc(r.plain)}</span>`]);
      if (r.holder) facts.push(["Held by", esc(r.holder)]);
      if (r.note) facts.push(["Notes", hl(r.note)]);
    } else if (r.type === "antibody") {
      facts.push(
        ["Catalog no.", `<span class="mono">${esc(r.name)}</span>`],
        ["Brand", esc(r.brand)],
        ["Host", esc(r.host)],
        [
          "Applications",
          esc(r.apps) + ' <span class="muted">(listed by vendor)</span>',
        ],
        ["Reacts with", esc(r.react)],
      );
      if (r.target) facts.push(["Target", esc(r.target)]);
      if (r.usedIn) facts.push(["Used in", esc(r.usedIn)]);
    } else if (r.type === "reference") {
      facts.push(["What it holds", esc(r.what)]);
      if (r.where) facts.push(["Hosted by", esc(r.where)]);
      if (r.note) facts.push(["Notes", hl(r.note)]);
    } else if (r.type !== "gap") {
      facts.push(["What it is", hl(r.what)]);
      if (r.where) facts.push(["Where", esc(r.where)]);
      if (r.contacts) facts.push(["Contact", contactList(r.contacts)]);
      if (r.note) facts.push(["Notes", hl(r.note)]);
    }
    if (r.areas.length)
      facts.push([
        "Research area",
        r.areas
          .map((a) => `<span class="chip">${areaShort(a)}</span>`)
          .join(" "),
      ]);
    return facts;
  }
  function openItem(id: string) {
    const r = all.find((x) => x.id === id);
    if (!r) return;
    openId = id;
    const A = ACCESS.find((x) => x.id === accessOf(r));
    $("#d-type").innerHTML =
      `<span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span>`;
    const facts = detailFacts(r);
    let get;
    if (r.type === "gap")
      get = `<div class="gapnote"><strong>Open need.</strong> ${esc(r.what)}</div>${r.url ? `<a class="btn" href="${r.url}" target="_blank" rel="noopener">${esc(r.urlLabel || "See the empty search")}</a>` : ""}`;
    else if (r.type === "service" && r.contacts)
      get = `<div class="getit"><span class="eyebrow">How to reach them</span>${contactList(r.contacts)}<a class="btn" href="${r.url}" target="_blank" rel="noopener">Read the source</a></div>`;
    else if (r.type === "paper" && !r.pmid)
      get = `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Not indexed in PubMed. Open it by DOI.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open by DOI</a></div>`;
    else if (r.type === "paper")
      get = `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Abstract on PubMed; full-text access depends on the journal.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open on PubMed</a></div>`;
    else if (r.access === "authors")
      get = `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">Not deposited in a repository. Contact the corresponding author of:</span>${r.refs.map((p) => `<a href="${citation(p).url}" target="_blank" rel="noopener">${esc(citation(p).au)} ${citation(p).year}, <i>${esc(citation(p).jr)}</i></a>`).join("")}${r.confirm ? `<span class="note-sm">${esc(r.confirm === true ? "Model type still to be confirmed from the paper’s methods." : r.confirm)}</span>` : ""}${r.caveat ? `<span class="note-sm">${esc(r.caveat)}</span>` : ""}</div>`;
    else
      get = `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">${A ? A.name + ": " : ""}${esc(r.where || "")}</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Go to ${esc(r.where || "source")}</a></div>`;
    const rel = related(r),
      picked = state.pick.includes(r.id);
    let evhtml = "";
    const e = r.evidence;
    if (e) {
      const rows = e.uses
        .map(
          (u) =>
            `<tr><td>${u.pmid ? `<a href="https://pubmed.ncbi.nlm.nih.gov/${u.pmid}/" target="_blank" rel="noopener">${esc(u.au)} ${u.year || ""}</a>` : u.url ? `<a href="${u.url}" target="_blank" rel="noopener">${esc(u.au)} ${u.year || ""}</a>` : esc(u.au)}<br><i>${esc(u.jr)}</i><br><span class="st ${STATUS[u.status].cls}">${STATUS[u.status].label}</span></td><td>${esc(u.app)}${u.sample ? `<br><span class="src">${esc(u.sample)}</span>` : ""}${u.ko ? `<br><span class="ko">${u.status === "verified" ? "Knockdown/knockout confirmed with this antibody" : "Knockdown/knockout validation claimed by vendor"}</span>` : ""}${u.note ? `<br><span class="src">${esc(u.note)}</span>` : ""}${u.flag ? `<span class="warn">⚠ ${esc(u.flag)}</span>` : ""}</td><td>${u.lab ? esc(u.lab) + "<br>" : ""}<span class="src">${esc(u.src)}</span></td></tr>`,
        )
        .join("");
      const counts = [
        r.citeab !== undefined
          ? `CiteAb: <strong>${r.citeab}</strong> citation${r.citeab === 1 ? "" : "s"}${r.citedApps ? ` (applications cited: ${esc(r.citedApps)})` : ""}`
          : "",
        r.vendorCites
          ? `Vendor lists <strong>${r.vendorCites}</strong> publications`
          : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const why =
        e.score === 3
          ? e.ko
            ? "A paper\u2019s full text confirms this item was used to show loss of SETD1B in knockdown or knockout material."
            : `Full texts confirm use by ${e.labs.size} separate labs: ${[...e.labs].map(esc).join("; ")}.`
          : e.score === 2
            ? "A paper\u2019s full text confirms it was used. No knockdown/knockout validation or second lab confirmed yet."
            : e.score === 1
              ? e.uses.length
                ? e.uses.every((u) => u.status === "abstract")
                  ? "Described in a conference abstract only. No peer-reviewed paper has been published, so nothing here has been checked against a full text."
                  : "Publications are listed for it, but none has been confirmed in a paper\u2019s full text yet."
                : "Citation databases count publications naming this product, but how it was used has not been checked."
              : "No publication using this item was found in the 21 full-text SETD1B papers, the vendor\u2019s citation list or CiteAb.";
      evhtml = `<section class="evidence" aria-labelledby="ev-h"><h3 id="ev-h">Evidence of use</h3><div>${evChip(r, false)}${appBadges(r)}</div><p>${why}</p>${counts ? `<p class="src muted">${counts}</p>` : ""}${rows ? `<div class="scroll-x"><table class="uses"><thead><tr><th scope="col">Publication · status</th><th scope="col">Used for</th><th scope="col">Lab · source</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}${r.usesNote ? `<p class="src muted">${esc(r.usesNote)}</p>` : ""}${r.type === "antibody" && (r.apps || r.vendorVal) ? `<div class="vclaim"><strong>Vendor-reported, not independently checked.</strong> ${r.apps ? "Tested applications: " + esc(r.apps) + ". " : ""}${r.vendorVal ? esc(r.vendorVal) : ""}</div>` : ""}${r.citeab ? `<a href="${r.url && r.url.includes("citeab") ? r.url : "https://www.citeab.com/antibodies/search?q=SETD1B"}" target="_blank" rel="noopener">See citations on CiteAb</a>` : ""}</section>`;
    }
    $("#d-body").innerHTML =
      `<h2 id="d-title">${r.type === "model" ? r.name : esc(titleOf(r))}</h2>${get}${evhtml}
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    <button type="button" class="clear self-start" data-pick-toggle="${r.id}">${picked ? "Remove from comparison" : "Add to comparison"}</button>
    ${rel.linked.length ? `<div class="related"><h3>Linked by the same paper</h3>${relList(rel.linked)}</div>` : ""}
    ${rel.same.length ? `<div class="related"><h3>Other resources in this area</h3>${relList(rel.same)}</div>` : ""}`;
    openDrawer(false);
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  function compareRows(items: Row[]) {
    const has = (t: Resource["type"]) => items.some((r) => r.type === t);
    const rows: [string, (r: Row) => string, boolean?][] = [
      ["Type", (r) => TYPE_LABEL[r.type] + (r.kind ? " · " + esc(r.kind) : "")],
      [
        "How to get it",
        (r) => {
          const A = ACCESS.find((x) => x.id === accessOf(r));
          return A ? A.name : "—";
        },
      ],
      ["Research area", (r) => r.areas.map(areaShort).join(", ") || "—"],
      ["Year", (r) => String(r.year || "—")],
    ];
    if (has("paper"))
      rows.push(
        [
          "Authors",
          (r) =>
            r.authors && r.authors.length
              ? r.authors.length > 2
                ? esc(r.authors[0] ?? "") +
                  ", …, " +
                  esc(r.authors.at(-1) ?? "")
                : esc(r.authors.join(", "))
              : r.au
                ? esc(r.au)
                : "—",
        ],
        ["Journal", (r) => (r.jr ? `<i>${esc(r.jr)}</i>` : "—")],
        ["PMID", (r) => (r.pmid ? `<span class="mono">${r.pmid}</span>` : "—")],
        ["Individuals reported", (r) => (r.nrep ? esc(r.nrep) : "—")],
        ["Institution", (r) => (r.inst ? esc(r.inst) : "—")],
        [
          "Corresponding author",
          (r) =>
            r.contacts ? r.contacts.map((c) => esc(c[0])).join(", ") : "—",
        ],
      );
    if (has("model"))
      rows.push(
        ["Organism", (r) => r.organism || "—"],
        ["What it is", (r) => (r.type === "model" ? esc(r.what) : "—")],
        [
          "Described in",
          (r) => (r.refs.length ? r.refs.map(shortCitation).join(", ") : "—"),
        ],
      );
    if (items.some((r) => r.species.length))
      rows.push([
        "Species",
        (r) =>
          r.species.length
            ? r.species.map(esc).join(", ") +
              (r.type === "antibody" ? " (reactivity)" : "")
            : "—",
      ]);
    if (items.some(isTool))
      rows.push(
        ["Evidence of use", (r) => r.evidence?.label ?? "—"],
        [
          "Verified in full text",
          (r) =>
            r.evidence
              ? `${r.evidence.vu.length} of ${r.evidence.uses.length} listed`
              : "—",
        ],
        [
          "Labs using it",
          (r) =>
            r.evidence?.labs.size
              ? [...r.evidence.labs].map(esc).join("; ")
              : "—",
        ],
      );
    if (has("antibody")) {
      rows.push(
        [
          "CiteAb citations",
          (r) =>
            r.type === "antibody" && r.citeab !== undefined
              ? String(r.citeab)
              : "—",
        ],
        ["Brand", (r) => (r.brand ? esc(r.brand) : "—")],
        ["Host", (r) => r.host || "—"],
        ["Reacts with", (r) => (r.react ? esc(r.react) : "—")],
      );
      APPS.forEach((a) =>
        rows.push([
          a,
          (r) => {
            if (r.type !== "antibody") return "—";
            const n = (r.uses || []).filter(
              (u) =>
                u.status === "verified" &&
                !u.flag &&
                appTokens(u.app).includes(a),
            ).length;
            if (n) return `Published (${n})`;
            if (
              (r.uses || []).some(
                (u) =>
                  u.status !== "verified" &&
                  !u.flag &&
                  appTokens(u.app).includes(a),
              )
            )
              return "Reported";
            if (appTokens(r.citedApps).includes(a)) return "Cited";
            if (appTokens(r.apps).includes(a)) return "Vendor-listed";
            return "No";
          },
          true,
        ]),
      );
    }
    const hasDetails = (r: Row) =>
      r.type !== "paper" && r.type !== "model" && r.type !== "antibody";
    if (items.some(hasDetails))
      rows.push(["Details", (r) => (hasDetails(r) ? esc(r.what) : "—")]);
    rows.push([
      "Source",
      (r) =>
        r.url
          ? `<a href="${r.url}" target="_blank" rel="noopener">Open</a>`
          : "—",
    ]);
    return rows;
  }
  function openCompare() {
    openId = null;
    const items = state.pick.map(pickedResource);
    const rows = compareRows(items)
      .map(([label, f, yn]) => {
        const vals = items.map(f),
          diff = new Set(vals.map(strip)).size > 1;
        if (vals.every((v) => v === "—")) return "";
        return `<tr class="${diff ? "diff" : ""}"><th scope="row">${label}</th>${vals.map((v) => `<td class="${yn ? (v.startsWith("Published") ? "yes" : v === "Cited" || v === "Reported" ? "mid" : v === "No" || v === "Vendor-listed" ? "no" : "") : ""}">${yn && v.startsWith("Published") ? "✓ " + v : v}</td>`).join("")}</tr>`;
      })
      .join("");
    $("#d-type").innerHTML = '<span class="eyebrow">Compare</span>';
    $("#d-body").innerHTML =
      `<h2 id="d-title">Comparing ${items.length} resources</h2>
    <p class="cmpnote">Rows marked ● differ between the selected resources. For each application: <strong>Published</strong> means a paper’s full text confirms that use; <strong>Reported</strong> means a citation list says so but the paper wasn’t checked; <strong>Cited</strong> means CiteAb counts citations for it; <strong>Vendor-listed</strong> is the vendor’s claim only.</p>
    <div class="cmpwrap"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Attribute</span></th>${items.map((r) => `<th scope="col"><span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span><br>${r.type === "model" ? r.name : esc(titleOf(r))}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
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
    const i = state.pick.indexOf(id);
    if (i >= 0) state.pick.splice(i, 1);
    else if (state.pick.length < 4) state.pick.push(id);
    renderTable();
    renderTray();
  }

  /* ---------- events ---------- */
  let qTimer: number | undefined;
  const setQuery = (v: string) => {
    state.q = v.trim();
    state.terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  };
  query.addEventListener("input", () => {
    window.clearTimeout(qTimer);
    qTimer = window.setTimeout(() => {
      setQuery(query.value);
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
    setQuery("");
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
        was = state.pick.includes(id);
      togglePick(id);
      openItem(id);
      $("#d-body [data-pick-toggle]").focus();
      announce(
        state.pick.includes(id)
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
    state.pick = [];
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
    if (id && all.some((r) => r.id === id)) openItem(id);
  };
  window.addEventListener("hashchange", fromHash);
  render();
  fromHash();
}
