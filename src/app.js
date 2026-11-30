(() => {
  const { AREAS, GROUPS, all, byPmid, uncurated, asOf } = INV;
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const strip = (s) => String(s).replace(/<[^>]+>/g, "");
  {
    const t = $("#asof"),
      d = new Date(asOf);
    t.dateTime = d.toISOString();
    t.textContent = d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
  {
    const q = document.getElementById("q"),
      full = q.placeholder,
      mq = matchMedia("(max-width: 480px)");
    const fit = () => {
      q.placeholder = mq.matches ? q.dataset.short : full;
    };
    mq.addEventListener("change", fit);
    fit();
  }
  const APPS = ["WB", "IHC", "IF", "IP", "ChIP", "ELISA"];
  const SP_ORDER = [
    "Human",
    "Mouse",
    "Rat",
    "Monkey",
    "Zebrafish",
    "Xenopus",
    "Drosophila",
    "C. elegans",
    "Yeast",
  ];

  const TYPES = [
    { id: "all", name: "All" },
    { id: "paper", name: "Papers" },
    { id: "model", name: "Models" },
    { id: "dataset", name: "Datasets" },
    { id: "reagents", name: "Reagents", types: ["antibody", "reagent"] },
    { id: "refs", name: "References", cats: ["reference"] },
    { id: "tool", name: "Tools", cats: ["tool"] },
    { id: "service", name: "Services", cats: ["service"] },
    { id: "gap", name: "Open needs" },
  ];
  const inTab = (r, t) => {
    if (t === "all") return true;
    const def = TYPES.find((x) => x.id === t) || {};
    if (def.cats) return def.cats.includes(subcatOf(r));
    return r.type === t || (def.types || []).includes(r.type);
  };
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
  const accessOf = (r) =>
    r.type === "paper"
      ? "open"
      : r.type === "org" || r.type === "gap"
        ? null
        : r.access;
  const areaShort = (id) => (AREAS.find((a) => a.id === id) || {}).short || id;
  const areaName = (id) => (AREAS.find((a) => a.id === id) || {}).name || id;
  const titleOf = (r) =>
    r.type === "paper"
      ? r.title
      : r.type === "antibody"
        ? `${r.brand} anti-${r.target || "SETD1B"} ${r.name}`
        : strip(r.name);
  const idOf = (r) => (r.pmid ? `PMID ${r.pmid}` : `DOI ${esc(r.doi || "")}`);
  const htmlTitle = (r) =>
    r.type === "model"
      ? r.name
      : r.type === "antibody"
        ? `${esc(r.brand)} anti-${esc(r.target || "SETD1B")} <span class="mono">${esc(r.name)}</span>`
        : hl(titleOf(r));
  const isTool = (r) =>
    r.type === "antibody" || r.type === "reagent" || r.type === "model";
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
  function computeEvidence(r) {
    if (!isTool(r)) return null;
    const uses = (r.uses || [])
      .slice()
      .sort((a, b) => STORDER[a.status] - STORDER[b.status]);
    const vu = uses.filter((u) => u.status === "verified" && !u.flag);
    const labs = new Set(vu.map((u) => u.lab).filter(Boolean)),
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
  function evChip(r, withCites = true) {
    const e = evidence(r);
    if (!e) return "";
    const extra =
      withCites && e.cites
        ? `<span class="evn">${e.vu.length ? e.vu.length + "/" + e.cites + " verified" : e.cites + " citations"}</span>`
        : "";
    return `<span class="ev ev${e.score}"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(e.label)}</span>${extra}</span>`;
  }
  const appTokens = (s) =>
    String(s || "")
      .replace(/-seq/g, "")
      .split(/[^A-Za-z]+/)
      .filter(Boolean);
  function appBadges(r) {
    if (r.type !== "antibody") return "";
    const uses = r.uses || [];
    const hit = (a, want) =>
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
  const SPECIES_BY_ID = {
    "d-gse180326": ["Mouse"],
    "d-gse319821": ["Human"],
    "d-episig": ["Human"],
    "d-weerts": ["Human"],
    "d-zhang54": ["Human"],
    "d-causes": ["Human"],
    "d-decipher": ["Human"],
    "rg-flag": ["Human"],
    "rg-rnascope": ["Mouse"],
    "rg-zf": ["Zebrafish"],
    "rg-shsetd1b": ["Human"],
    "rg-px458": ["Human"],
    "rg-dtag": ["Human"],
    "rg-qpcr-labonne": ["Human"],
    "rg-qpcr-biorad-probe": ["Human"],
    "rg-qpcr-biorad-sybr": ["Human"],
    "d-prjna639501": ["Human"],
    "rg-si-dharmacon": ["Human"],
    "rg-si-lindner": ["Human"],
    "rg-si-ortmann": ["Human"],
    "rg-si-ss": ["Human"],
    "rg-si-stealth": ["Human"],
    "rg-crispra-origene": ["Human"],
    "rg-lysate-accegen": ["Human"],
    /* 29 Nov 2026: references, tools, services and open needs, tagged by what each entry is about. Clinical resources,
     registries, the human gene's identifiers and protein atlas, the methylation test and classifier, and the four open
     needs (all framed around patients, human cell models or human/patient-variant constructs) are Human. MGI and IMPC
     are the mouse-gene resources. */
    "r-genereviews": ["Human"],
    "r-sfari": ["Human"],
    "r-hpa": ["Human"],
    "r-registry": ["Human"],
    "r-omim": ["Human"],
    "r-ids": ["Human"],
    "r-genematcher": ["Human"],
    "r-clingen-dosage": ["Human"],
    "r-episign-test": ["Human"],
    "r-episignalr": ["Human"],
    "s-gibson": ["Human"],
    "g-plasmid": ["Human"],
    "g-searchlight": ["Human"],
    "g-onelab": ["Human"],
    "g-rawdata": ["Human"],
    "r-mgi": ["Mouse"],
    "r-impc": ["Mouse"],
  };
  const SP_NORM = (w) =>
    ({
      human: "Human",
      mouse: "Mouse",
      rat: "Rat",
      monkey: "Monkey",
      xenopus: "Xenopus",
      zebrafish: "Zebrafish",
    })[w.toLowerCase()];
  /* Papers (29 Nov 2026): clinical papers study patients, so Human. Biology papers are tagged with the species of the
   material studied, from each paper's methods or structure record; host mice for xenografts are not counted, nor are
   cells used only to validate an antibody. A review is tagged with every organism it covers in its own right (a
   section or sustained treatment of that organism's work), and its row says "covered" rather than "studied". */
  const PAPER_SPECIES = {
    41933071: ["Mouse"],
    40033033: ["Mouse"],
    41087863: ["Human"],
    37030068: ["Human"],
    37790395: ["Mouse", "Rat"],
    34806773: ["Mouse"],
    35137160: ["Mouse"],
    35196069: ["Human"],
    34155378: ["Human"],
    32389824: ["Human", "Mouse", "Drosophila", "C. elegans", "Yeast"],
    33006969: ["Human"],
    29916805: ["Mouse"],
    28619824: ["Mouse"],
    27519569: ["Xenopus"],
    24550110: ["Mouse"],
    22927943: ["Human", "Mouse"],
    17355966: ["Human"],
    41941749: ["Human"],
    40341256: ["Human", "Mouse"],
    10231032: ["Human"],
    22665483: ["Human"],
    25561738: ["Human"],
    29138278: ["Human"],
    32637595: ["Mouse"],
    32958894: ["Human", "Mouse", "Drosophila", "Yeast"],
    39639179: ["Mouse"],
    29937342: ["Human"],
  };
  function speciesOf(r) {
    if (SPECIES_BY_ID[r.id]) return SPECIES_BY_ID[r.id];
    if (r.type === "paper")
      return r.group === "biology" ? PAPER_SPECIES[r.pmid] || [] : ["Human"];
    if (r.type === "model")
      return [SP_NORM(String(r.organism).split(" ")[0]) || r.organism];
    if (r.type === "antibody")
      return [
        ...new Set(
          String(r.react || "")
            .split(/[^A-Za-z]+/)
            .map(SP_NORM)
            .filter(Boolean),
        ),
      ];
    return [];
  }
  all.forEach((r) => {
    r.species = speciesOf(r);
    r._ev = computeEvidence(r);
  });
  const evidence = (r) => r._ev; // computed once; the data never changes after load
  const SPECIES = [...new Set(all.flatMap((r) => r.species))]
    .sort((a, b) => SP_ORDER.indexOf(a) - SP_ORDER.indexOf(b))
    .map((x) => ({ id: x, name: x }));
  const isReview = (r) => r.type === "paper" && r.kind === "Review";
  const spNote = (r) =>
    r.type === "antibody" ? "reactivity" : isReview(r) ? "covered" : "";
  const speciesCell = (r) =>
    !r.species.length
      ? ""
      : `<span class="spl">${r.species.map(esc).join(", ")}</span>${spNote(r) ? `<span class="spn">${spNote(r)}</span>` : ""}`;
  all.forEach(
    (r) =>
      (r._h = [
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
        (r.refs || [])
          .map((p) => (byPmid[p].authors || []).join(" "))
          .join(" "),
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
        (r.areas || []).map(areaName).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()),
  );

  const state = {
    q: "",
    terms: [],
    type: "all",
    areas: new Set(),
    access: new Set(),
    ev: new Set(),
    sp: new Set(),
    rtype: new Set(),
    sub: null,
    sort: { key: "year", dir: "desc" },
    pick: [],
  };
  try {
    const s = JSON.parse(localStorage.getItem("hub-state") || "null");
    if (s && s.sort) state.sort = s.sort;
  } catch {
    /* storage unavailable */
  }
  const save = () => {
    try {
      localStorage.setItem("hub-state", JSON.stringify({ sort: state.sort }));
    } catch {
      /* storage unavailable */
    }
  };

  /* ---------- filtering ---------- */
  function matches(r, skip) {
    if (skip !== "type" && !inTab(r, state.type)) return false;
    if (
      skip !== "type" &&
      skip !== "sub" &&
      state.sub &&
      subcatOf(r) !== state.sub
    )
      return false;
    if (state.terms.length && !state.terms.every((x) => r._h.includes(x)))
      return false;
    if (
      skip !== "areas" &&
      state.areas.size &&
      !(r.areas || []).some((a) => state.areas.has(a))
    )
      return false;
    if (
      skip !== "access" &&
      state.access.size &&
      !state.access.has(accessOf(r))
    )
      return false;
    if (
      skip !== "sp" &&
      state.sp.size &&
      !r.species.some((x) => state.sp.has(x))
    )
      return false;
    if (
      skip !== "rtype" &&
      state.rtype.size &&
      !FACETS.rtype(r).some((x) => state.rtype.has(x))
    )
      return false;
    if (
      skip !== "ev" &&
      state.ev.size &&
      !(r._ev && state.ev.has(String(r._ev.score)))
    )
      return false;
    return true;
  }
  function hl(text) {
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
  function authorLine(r) {
    const a = r.authors || [];
    if (!a.length) return esc(r.au);
    let out =
      a.length <= 3
        ? hl(a.join(", "))
        : `${hl(a[0])}, …, ${hl(a.at(-1))} <span class="mono">(${a.length} authors)</span>`;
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
  function refAuthorHit(r) {
    const t = qTerms();
    if (!t.length || !(r.refs || []).length) return "";
    const names = [
      ...new Set(r.refs.flatMap((p) => byPmid[p].authors || [])),
    ].filter((n) => t.some((x) => n.toLowerCase().includes(x)));
    return names.length
      ? ` · author match: ${names.slice(0, 3).map(hl).join(", ")}`
      : "";
  }

  /* ---------- heatmap ---------- */
  /* One row of counts, one cell per resource tab (all but "All"). Each count is the number that tab shows,
   so the map moves with the search box and the filters exactly as the tabs do. */
  const MAPCOLS = TYPES.filter((t) => t.id !== "all");
  const tabCount = (id) =>
    all.filter((r) => inTab(r, id) && matches(r, "type")).length;
  const lvl = (n) => (n === 0 ? 0 : n < 5 ? 1 : n < 20 ? 2 : 3); // shading bands: 1–4, 5–19, 20 or more
  let mapFocus = MAPCOLS[0].id; // the count that holds the row's single tab stop
  const mapVertMQ = matchMedia("(max-width: 880px)"); // narrow screens: one row per tab instead of seven columns
  function renderMap() {
    const tabOn = state.type !== "all";
    if (mapVertMQ.matches) return renderMapVert(tabOn);
    let h = `<caption class="sr">Number of SETD1B resources in each tab of the table below. Select a count to open that tab.</caption><thead><tr><th scope="col"><span class="sr">Row</span></th>${MAPCOLS.map((c) => `<th scope="col"><button type="button" data-col="${c.id}" aria-pressed="${state.type === c.id}">${esc(c.name)}</button></th>`).join("")}</tr></thead><tbody><tr><th scope="row"><button type="button" data-all aria-pressed="${!tabOn}">Counts</button></th>`;
    MAPCOLS.forEach((c) => {
      const n = tabCount(c.id),
        isGap = c.id === "gap";
      const cls = isGap && n ? "gap has" : "l" + lvl(n);
      const label = `${c.name}: ${n}${isGap ? (n === 1 ? " open need" : " open needs") : n === 1 ? " resource" : " resources"}`;
      h += `<td><button type="button" class="cell ${cls}" data-c="${c.id}" tabindex="${mapFocus === c.id ? 0 : -1}" aria-pressed="${state.type === c.id}" aria-label="${esc(label)}">${n || "·"}</button></td>`;
    });
    const m = $("#map");
    m.innerHTML = h + "</tr></tbody>";
    m.classList.remove("vert");
    m.classList.toggle("dim", tabOn);
    $("#stats").innerHTML =
      `<span><b>${tabCount("all")}</b>resources</span><span class="g"><b>${tabCount("gap")}</b>open needs</span>`;
  }

  function renderMapVert(tabOn) {
    let h = `<caption class="sr">Number of SETD1B resources in each tab of the table below. Select a count to open that tab.</caption><tbody>`;
    MAPCOLS.forEach((c) => {
      const n = tabCount(c.id),
        isGap = c.id === "gap",
        cls = isGap && n ? "gap has" : "l" + lvl(n);
      h += `<tr><th scope="row"><button type="button" data-col="${c.id}" aria-pressed="${state.type === c.id}">${esc(c.name)}</button></th><td><button type="button" class="cell ${cls}" data-c="${c.id}" tabindex="${mapFocus === c.id ? 0 : -1}" aria-pressed="${state.type === c.id}" aria-label="${esc(c.name + ": " + n)}">${n || "·"}</button></td></tr>`;
    });
    const m = $("#map");
    m.innerHTML = h + "</tbody>";
    m.classList.add("vert");
    m.classList.toggle("dim", tabOn);
    $("#stats").innerHTML =
      `<span><b>${tabCount("all")}</b>resources</span><span class="g"><b>${tabCount("gap")}</b>open needs</span>`;
  }
  mapVertMQ.addEventListener("change", () => renderMap());

  /* ---------- facets, tabs, table ---------- */
  const RTYPES = [
    ["antibody", "Antibodies"],
    ["rnai", "Knockdown (RNAi)"],
    ["crispr", "CRISPR"],
    ["expr", "Expression constructs"],
    ["qpcr", "qPCR primers"],
    ["insitu", "In situ probes"],
    ["other", "Control lysates"],
  ].map(([id, name]) => ({ id, name }));
  const SUBLABEL = {
    disorder: GROUPS.disorder,
    cohort: GROUPS.cohort,
    biology: GROUPS.biology,
    antibody: "Antibodies",
    expr: "Expression constructs",
    rnai: "Knockdown (RNAi)",
    crispr: "CRISPR",
    qpcr: "qPCR primers",
    insitu: "In situ probes",
    reference: "References",
    service: "Services",
    tool: "Tools",
  };
  const subcatOf = (r) => (r.type === "paper" ? r.group : r.rclass || r.type); // papers split by paper type
  function renderSubtabs() {
    const el = $("#subtabs"),
      t = TYPES.find((x) => x.id === state.type) || {};
    if (!t.subs) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    const n = (k) =>
      all.filter(
        (r) =>
          inTab(r, state.type) &&
          (!k || subcatOf(r) === k) &&
          matches(r, "sub"),
      ).length;
    el.innerHTML =
      '<span class="lbl">Show:</span>' +
      [[null, "All " + t.name.toLowerCase()]]
        .concat(t.subs.map((k) => [k, SUBLABEL[k] || k]))
        .map(
          ([k, lab]) =>
            `<button type="button" data-sub="${k || ""}" aria-pressed="${(state.sub || null) === k}">${lab}<span class="n">${n(k)}</span></button>`,
        )
        .join("");
  }
  function renderTabs() {
    $("#tabs").innerHTML = TYPES.map((t) => {
      const gap = t.id === "gap" ? " gap" : "";
      return `<button type="button" class="tab${gap}" role="tab" id="tab-${t.id}" aria-selected="${state.type === t.id}" aria-controls="panel" tabindex="${state.type === t.id ? 0 : -1}" data-type="${t.id}"><span class="lbl">${t.name}</span> <span class="n">${tabCount(t.id)}</span></button>`;
    }).join("");
    $("#panel").setAttribute("aria-labelledby", "tab-" + state.type);
  }
  function optList(el, items, set, key) {
    // Options nothing on this tab has are left out; options emptied only by the search or another filter stay, greyed.
    const has = (r, id) =>
      key === "areas"
        ? (r.areas || []).includes(id)
        : key === "sp"
          ? r.species.includes(id)
          : key === "ev"
            ? !!(r._ev && String(r._ev.score) === id)
            : key === "access"
              ? accessOf(r) === id
              : key === "rtype"
                ? FACETS.rtype(r)[0] === id
                : r.type === "paper" && r.group === id;
    el.innerHTML = items
      .filter(
        (it) =>
          set.has(it.id) ||
          all.some((r) => inTab(r, state.type) && has(r, it.id)),
      )
      .map((it) => {
        const n = all.filter((r) => matches(r, key) && has(r, it.id)).length;
        const id = `f-${key}-${it.id}`;
        return `<label class="opt${n ? "" : " zero"}" for="${id}"><input type="checkbox" id="${id}" data-key="${key}" value="${it.id}" ${set.has(it.id) ? "checked" : ""}>${esc(it.name)}<span class="n">${n}</span></label>`;
      })
      .join("");
  }
  function metaOf(r) {
    if (r.type === "paper")
      return `${authorLine(r)} · <i>${esc(r.jr)}</i> · <span class="mono">${idOf(r)}</span>${r.lang ? " · in " + r.lang : ""}${r.nrep ? " · " + hl(r.nrep) : ""}`;
    if (r.type === "model")
      return `${esc(r.what)}${r.refs.length ? " · described in " + r.refs.map((p) => esc(byPmid[p].au.split(" ")[0]) + " " + byPmid[p].year).join(", ") : ""}${refAuthorHit(r)}`;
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
  function accessCell(r) {
    const A = ACCESS.find((x) => x.id === accessOf(r));
    let out = A ? `<span class="pill ${A.pill}">${A.short}</span>` : "";
    if (r.confirm) out += '<span class="pill confirm">Confirm</span>';
    if (r.alias)
      out += `<span class="pill confirm mono" title="Indexed under the older gene name">${r.alias}</span>`;
    return `<span class="stack">${out}</span>`;
  }
  function sorted(rows) {
    const { key, dir } = state.sort,
      k = dir === "asc" ? 1 : -1;
    const v = (r) =>
      key === "species"
        ? r.species.join(", ") || "~"
        : key === "evidence"
          ? r._ev
            ? r._ev.score * 1000 + r._ev.cites + r._ev.uses.length * 5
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
    const showSp = facetApplies("sp", state.type); // column shows where the Species filter does
    const showEv = all.some((r) => inTab(r, state.type) && r._ev); // evidence key and column only where something has evidence
    $("table.res").classList.toggle("noev", !showEv);
    $(".evlegend").hidden = !showEv;
    $("table.res").classList.toggle("nosp", !showSp);
    const rows = sorted(all.filter((r) => matches(r)));
    $("#count").textContent =
      `${rows.length} ${rows.length === 1 ? "resource" : "resources"}`;
    document
      .querySelectorAll(".res thead th[data-sort]")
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
      <td><span class="areas">${(r.areas || []).map((a) => `<span class="chip">${areaShort(a)}</span>`).join("")}</span></td>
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
    const chips = [];
    [...state.areas].forEach((a) =>
      chips.push({ label: areaName(a), k: "area", v: a }),
    );
    $("#achips").innerHTML = chips
      .map(
        (c) =>
          `<button type="button" class="achip" data-k="${c.k}" data-v="${c.v || ""}" aria-label="Remove filter ${esc(c.label)}">${esc(c.label)}<span aria-hidden="true">×</span></button>`,
      )
      .join("");
    $("#clear").hidden = !(
      state.q ||
      state.areas.size ||
      state.access.size ||
      state.ev.size ||
      state.sp.size ||
      state.rtype.size
    );
  }
  function renderTray() {
    const n = state.pick.length;
    $("#tray").hidden = !n;
    $("#tray-txt").textContent =
      n < 2 ? "Tick one more to compare" : `${n} of 4 selected`;
    $("#picks").innerHTML = state.pick
      .map((id) => {
        const r = all.find((x) => x.id === id);
        return `<span class="pick"><span>${esc(titleOf(r))}</span><button type="button" data-unpick="${id}" aria-label="Remove ${esc(titleOf(r).slice(0, 60))} from comparison">×</button></span>`;
      })
      .join("");
    $("#tray-go").disabled = n < 2;
  }
  function render() {
    renderMap();
    renderTabs();
    renderSubtabs();
    optList($("#f-areas"), AREAS, state.areas, "areas");
    optList($("#f-access"), ACCESS, state.access, "access");
    optList($("#f-ev"), EVLEVELS, state.ev, "ev");
    optList($("#f-sp"), SPECIES, state.sp, "sp");
    optList($("#f-rtype"), RTYPES, state.rtype, "rtype");
    Object.keys(FACETS).forEach((k) => {
      $("#fs-" + k).hidden = !facetApplies(k, state.type);
    });
    $("#nofilters").hidden = Object.keys(FACETS).some((k) =>
      facetApplies(k, state.type),
    ); // the column keeps its place; it just says so
    renderChips();
    renderTable();
    renderTray();
    save();
  }

  /* ---------- detail + compare ---------- */
  function related(r) {
    const refs = new Set(
      r.type === "paper" ? [r.pmid, r.doi].filter(Boolean) : r.refs || [],
    );
    const linked = all.filter(
      (x) =>
        x !== r &&
        ((x.type === "paper" &&
          (refs.has(x.pmid) || (x.doi && refs.has(x.doi)))) ||
          (x.refs || []).some((p) => refs.has(p))),
    );
    const same = all.filter(
      (x) =>
        x !== r &&
        !linked.includes(x) &&
        x.type !== "paper" &&
        (x.areas || []).some((a) => (r.areas || []).includes(a)),
    );
    return { linked, same: same.slice(0, 6) };
  }
  const relList = (items) =>
    `<ul>${items.map((x) => `<li><button type="button" data-open="${x.id}"><span class="typelabel t-${x.type}">${TYPE_LABEL[x.type]}</span><span class="rt">${x.type === "model" ? x.name : esc(titleOf(x))}</span></button></li>`).join("")}</ul>`;
  function fullAuthors(r) {
    const a = r.authors || [];
    if (!a.length) return "No authors listed";
    const fmt = (n) => hl(n);
    if (a.length <= 12) return a.map(fmt).join(", ");
    return `${a.slice(0, 8).map(fmt).join(", ")}, … ${fmt(a.at(-1))}<details class="more"><summary>Show all ${a.length} authors</summary><p>${a.map(fmt).join(", ")}</p></details>`;
  }
  function contactList(cs) {
    return `<span class="contacts">${cs.map(([n, e]) => `<span class="contact"><span>${esc(n)}</span> <span class="mono email">${esc(e)}</span><button type="button" class="copy" data-copy="${esc(e)}" aria-label="Copy ${esc(e)}">Copy</button></span>`).join("")}</span>`;
  }
  /* The drawer is a modal dialog: everything behind it is made inert while it is open. */
  let lastFocus = null,
    openId = null;
  const BACKDROP = [".skip", ".mast", "#main", ".footer", "#tray"];
  const announce = (msg) => {
    const a = $("#announce");
    a.textContent = "";
    setTimeout(() => {
      a.textContent = msg;
    }, 50);
  };
  function openDrawer(wide) {
    $("#drawer").classList.toggle("wide", !!wide);
    $("#drawer").hidden = false;
    $("#scrim").hidden = false;
    document.documentElement.classList.add("modal-open");
    BACKDROP.forEach((sel) => {
      const el = $(sel);
      if (el) el.inert = true;
    });
    $("#d-body").scrollTop = 0;
    $("#d-close").focus();
  }
  function openItem(id) {
    const r = all.find((x) => x.id === id);
    if (!r) return;
    openId = id;
    const A = ACCESS.find((x) => x.id === accessOf(r));
    $("#d-type").innerHTML =
      `<span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span>`;
    let facts = [];
    if (r.type === "paper")
      facts = [
        ["Authors", fullAuthors(r)],
        [
          "Last author",
          (r.authors || []).length > 1 ? hl(r.authors.at(-1)) : "—",
        ],
        ["Journal", `<i>${esc(r.jr)}</i>`],
        ["Year", r.year],
        [
          r.pmid ? "PMID" : "DOI",
          `<span class="mono">${r.pmid || esc(r.doi)}</span>`,
        ],
        ["Study type", esc(r.kind || GROUPS[r.group])],
      ].concat(
        r.nrep ? [["Individuals reported", hl(r.nrep)]] : [],
        r.inst ? [["Institution", esc(r.inst)]] : [],
        r.contacts ? [["Corresponding author", contactList(r.contacts)]] : [],
        r.variants
          ? [
              [
                "Variants as published",
                `<ul class="vlist">${r.variants.map((v) => `<li>${hl(v)}</li>`).join("")}</ul>`,
              ],
            ]
          : [],
        r.data ? [["Data availability", hl(r.data)]] : [],
        r.notes ? [["Notes", hl(r.notes)]] : [],
        r.citedBy ? [["Found via", "Cited in " + esc(r.citedBy)]] : [],
        r.lang ? [["Language", r.lang]] : [],
        r.alias
          ? [
              [
                "Indexed as",
                `<span class="mono">${r.alias}</span> (older gene name)`,
              ],
            ]
          : [],
        r.species.length
          ? [
              [
                isReview(r) ? "Species covered" : "Species studied",
                r.species.map(esc).join(", "),
              ],
            ]
          : [],
        [
          [
            "Curation",
            r.fulltext === true
              ? "Full text reviewed"
              : r.fulltext === "partial"
                ? "Full text partly readable"
                : "Title and abstract only",
          ],
        ],
      );
    if (r.type === "model")
      facts = [
        ["What it is", esc(r.what)],
        ["Organism", esc(r.organism)],
      ]
        .concat(
          r.refs.length
            ? [
                [
                  "Senior authors",
                  [
                    ...new Set(
                      r.refs
                        .map((p) => (byPmid[p].authors || []).at(-1))
                        .filter(Boolean),
                    ),
                  ]
                    .map(hl)
                    .join(", "),
                ],
              ]
            : [],
        )
        .concat(
          r.access === "repository"
            ? [["Allele", `<span class="mono">${esc(r.plain)}</span>`]]
            : [],
          r.holder ? [["Held by", esc(r.holder)]] : [],
          r.note ? [["Notes", hl(r.note)]] : [],
        );
    if (r.type === "antibody")
      facts = [
        ["Catalog no.", `<span class="mono">${esc(r.name)}</span>`],
        ["Brand", esc(r.brand)],
        ["Host", esc(r.host)],
        [
          "Applications",
          esc(r.apps) + ' <span class="muted">(listed by vendor)</span>',
        ],
        ["Reacts with", esc(r.react)],
      ].concat(
        r.target ? [["Target", esc(r.target)]] : [],
        r.usedIn ? [["Used in", esc(r.usedIn)]] : [],
      );
    if (
      r.type === "dataset" ||
      r.type === "reagent" ||
      r.type === "service" ||
      r.type === "tool"
    )
      facts = [["What it is", hl(r.what)]].concat(
        r.where ? [["Where", esc(r.where)]] : [],
        r.contacts ? [["Contact", contactList(r.contacts)]] : [],
        r.note ? [["Notes", hl(r.note)]] : [],
      );
    if (r.type === "reference" || r.type === "org")
      facts = [["What it holds", esc(r.what)]].concat(
        r.where ? [["Hosted by", esc(r.where)]] : [],
        r.note ? [["Notes", hl(r.note)]] : [],
      );
    if ((r.areas || []).length)
      facts.push([
        "Research area",
        r.areas
          .map((a) => `<span class="chip">${areaShort(a)}</span>`)
          .join(" "),
      ]);
    let get;
    if (r.type === "gap")
      get = `<div class="gapnote"><strong>Open need.</strong> ${esc(r.what)}</div>${r.url ? `<a class="btn" href="${r.url}" target="_blank" rel="noopener">${esc(r.urlLabel || "See the empty search")}</a>` : ""}`;
    else if (r.type === "service" && r.contacts)
      get = `<div class="getit"><span class="eyebrow">How to reach them</span>${contactList(r.contacts || [])}<a class="btn" href="${r.url}" target="_blank" rel="noopener">Read the source</a></div>`;
    else if (r.type === "paper" && !r.pmid)
      get = `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Not indexed in PubMed. Open it by DOI.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open by DOI</a></div>`;
    else if (r.type === "paper")
      get = `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Abstract on PubMed; full-text access depends on the journal.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open on PubMed</a></div>`;
    else if (r.access === "authors")
      get = `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">Not deposited in a repository. Contact the corresponding author of:</span>${r.refs.map((p) => `<a href="${byPmid[p].url}" target="_blank" rel="noopener">${esc(byPmid[p].au)} ${byPmid[p].year}, <i>${esc(byPmid[p].jr)}</i></a>`).join("")}${r.confirm ? `<span class="note-sm">${esc(r.confirm === true ? "Model type still to be confirmed from the paper’s methods." : r.confirm)}</span>` : ""}${r.caveat ? `<span class="note-sm">${esc(r.caveat)}</span>` : ""}</div>`;
    else
      get = `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">${A ? A.name + ": " : ""}${esc(r.where || "")}</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Go to ${esc(r.where || "source")}</a></div>`;
    const rel = related(r),
      picked = state.pick.includes(r.id);
    let evhtml = "";
    const e = evidence(r);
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
  function compareRows(items) {
    const has = (t) => items.some((r) => r.type === t);
    const rows = [
      ["Type", (r) => TYPE_LABEL[r.type] + (r.kind ? " · " + esc(r.kind) : "")],
      [
        "How to get it",
        (r) => {
          const A = ACCESS.find((x) => x.id === accessOf(r));
          return A ? A.name : "—";
        },
      ],
      [
        "Research area",
        (r) => (r.areas || []).map(areaShort).join(", ") || "—",
      ],
      ["Year", (r) => r.year || "—"],
    ];
    if (has("paper"))
      rows.push(
        [
          "Authors",
          (r) =>
            r.authors && r.authors.length
              ? r.authors.length > 2
                ? esc(r.authors[0]) + ", …, " + esc(r.authors.at(-1))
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
          (r) =>
            (r.refs || []).length
              ? r.refs
                  .map(
                    (p) =>
                      esc(byPmid[p].au.split(" ")[0]) + " " + byPmid[p].year,
                  )
                  .join(", ")
              : "—",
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
        ["Evidence of use", (r) => (isTool(r) ? evidence(r).label : "—")],
        [
          "Verified in full text",
          (r) =>
            isTool(r)
              ? `${evidence(r).vu.length} of ${evidence(r).uses.length} listed`
              : "—",
        ],
        [
          "Labs using it",
          (r) =>
            isTool(r) && evidence(r).labs.size
              ? [...evidence(r).labs].map(esc).join("; ")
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
    if (
      ["reference", "tool", "gap", "org", "dataset", "reagent", "service"].some(
        has,
      )
    )
      rows.push([
        "Details",
        (r) =>
          [
            "reference",
            "tool",
            "gap",
            "org",
            "dataset",
            "reagent",
            "service",
          ].includes(r.type)
            ? esc(r.what)
            : "—",
      ]);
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
    const items = state.pick.map((id) => all.find((x) => x.id === id));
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
  function selectText(el) {
    if (!el) return;
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const sl = getSelection();
    sl.removeAllRanges();
    sl.addRange(rg);
  }
  function closeDrawer() {
    $("#drawer").hidden = true;
    $("#scrim").hidden = true;
    document.documentElement.classList.remove("modal-open");
    BACKDROP.forEach((sel) => {
      const el = $(sel);
      if (el) el.inert = false;
    });
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
    const back =
      lastFocus && document.contains(lastFocus)
        ? lastFocus
        : openId && $(`#rows [data-open="${openId}"]`);
    (back || $("#q")).focus();
    lastFocus = null;
    openId = null;
  }
  function togglePick(id) {
    const i = state.pick.indexOf(id);
    if (i >= 0) state.pick.splice(i, 1);
    else if (state.pick.length < 4) state.pick.push(id);
    renderTable();
    renderTray();
  }

  /* ---------- events ---------- */
  let qTimer;
  const setQuery = (v) => {
    state.q = v.trim();
    state.terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  };
  $("#q").addEventListener("input", (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      setQuery(e.target.value);
      render();
    }, 120);
  });
  $("#map").addEventListener("click", (e) => {
    const cell = e.target.closest(".cell"),
      col = e.target.closest("[data-col]"),
      allBtn = e.target.closest("[data-all]");
    let key;
    if (cell || col) {
      const id = (cell || col).dataset[cell ? "c" : "col"];
      if (cell) mapFocus = id;
      setTab(state.type === id ? "all" : id);
      key = cell ? `.cell[data-c="${id}"]` : `[data-col="${id}"]`;
    } else if (allBtn) {
      setTab("all");
      key = "[data-all]";
    } else return;
    render();
    const again = $("#map").querySelector(key);
    if (again) again.focus();
  });
  $("#map").addEventListener("keydown", (e) => {
    const b = e.target.closest(".cell");
    if (!b) return;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[
      e.key
    ];
    if (!mv) return;
    e.preventDefault();
    const ci = MAPCOLS.findIndex((c) => c.id === b.dataset.c),
      nc = MAPCOLS[Math.min(MAPCOLS.length - 1, Math.max(0, ci + mv))].id;
    const next = $("#map").querySelector(`.cell[data-c="${nc}"]`);
    b.tabIndex = -1;
    next.tabIndex = 0;
    mapFocus = nc;
    next.focus();
  });
  /* A sidebar filter shows on a tab only if every item on that tab has a value for it and there is more than one value
   to choose between; otherwise it would silently drop rows or offer one option. Worked out from the data, so it follows
   the entries. A filter that stops applying is cleared, so nothing filters the table from out of sight. */
  const FACETS = {
    areas: (r) => r.areas || [],
    access: (r) => (accessOf(r) ? [accessOf(r)] : []),
    sp: (r) => r.species,
    ev: (r) => (r._ev ? [String(r._ev.score)] : []),
    rtype: (r) =>
      r.type === "antibody" || r.type === "reagent" ? [subcatOf(r)] : [],
  };
  const facetApplies = (key, tab) => {
    const rows = all.filter((r) => inTab(r, tab)),
      v = FACETS[key];
    return (
      rows.length > 0 &&
      rows.every((r) => v(r).length) &&
      [...new Set(rows.flatMap(v))].some((x) =>
        rows.some((r) => !v(r).includes(x)),
      )
    );
  }; // every item has a value, and at least one option would narrow the list
  function setTab(id) {
    if (state.type === id) return;
    state.type = id;
    state.sub = null;
    Object.keys(FACETS).forEach((k) => {
      if (!facetApplies(k, id)) state[k].clear();
    });
    if (id === "reagents" || id === "model")
      state.sort = { key: "evidence", dir: "desc" };
    else if (state.sort.key === "evidence")
      state.sort = { key: "year", dir: "desc" };
  }
  function selectTab(id) {
    setTab(id);
    render();
    $("#tab-" + id).focus();
  }
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest(".tab");
    if (b) selectTab(b.dataset.type);
  });
  $("#tabs").addEventListener("keydown", (e) => {
    const i = TYPES.findIndex((t) => t.id === state.type),
      last = TYPES.length - 1;
    const to = {
      ArrowRight: (i + 1) % TYPES.length,
      ArrowLeft: (i + last) % TYPES.length,
      Home: 0,
      End: last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    selectTab(TYPES[to].id);
  });
  $("#facets").addEventListener("change", (e) => {
    const i = e.target;
    if (!i.dataset.key) return;
    const set = state[i.dataset.key];
    i.checked ? set.add(i.value) : set.delete(i.value);
    const id = i.id;
    render();
    const again = document.getElementById(id);
    if (again) again.focus();
  });
  $("#achips").addEventListener("click", (e) => {
    const b = e.target.closest(".achip");
    if (!b) return;
    if (b.dataset.k === "area") state.areas.delete(b.dataset.v);
    render();
    const next = $("#achips .achip");
    (next || $("#count")).focus();
  });
  $("#subtabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-sub]");
    if (!b) return;
    const k = b.dataset.sub;
    state.sub = k || null;
    render();
    $(`#subtabs button[data-sub="${k}"]`).focus();
  });
  $("#clear").addEventListener("click", () => {
    setQuery("");
    $("#q").value = "";
    state.areas.clear();
    state.access.clear();
    state.ev.clear();
    state.sp.clear();
    state.rtype.clear();
    state.sub = null;
    render();
  });
  $("#facet-toggle").addEventListener("click", (e) => {
    const f = $("#facets");
    f.classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", f.classList.contains("open"));
  });
  document.querySelector(".res thead").addEventListener("click", (e) => {
    const th = e.target.closest("th[data-sort]");
    if (!th) return;
    const k = th.dataset.sort;
    state.sort =
      state.sort.key === k
        ? { key: k, dir: state.sort.dir === "asc" ? "desc" : "asc" }
        : { key: k, dir: k === "year" ? "desc" : "asc" };
    renderTable();
    save();
    th.querySelector("button").focus();
  });
  $("#rows").addEventListener("change", (e) => {
    const c = e.target.closest("[data-pick]");
    if (!c) return;
    togglePick(c.dataset.pick);
    const again = document.getElementById(c.id);
    if (again) again.focus();
  });
  $("#rows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]");
    if (b) {
      lastFocus = b;
      openItem(b.dataset.open);
    }
  });
  $("#d-body").addEventListener("click", (e) => {
    const cp = e.target.closest("[data-copy]");
    if (cp) {
      const t = cp.dataset.copy,
        email = cp.previousElementSibling;
      const done = () => {
        cp.textContent = "Copied";
        announce("Copied " + t);
        setTimeout(() => {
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
    const o = e.target.closest("[data-open]");
    if (o) {
      openItem(o.dataset.open);
      return;
    }
    const t = e.target.closest("[data-pick-toggle]");
    if (t) {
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
    const b = e.target.closest("[data-unpick]");
    if (b) togglePick(b.dataset.unpick);
  });
  $("#tray-clear").addEventListener("click", () => {
    state.pick = [];
    renderTable();
    renderTray();
  });
  $("#tray-go").addEventListener("click", (e) => {
    lastFocus = e.currentTarget;
    openCompare();
  });
  $("#d-close").addEventListener("click", closeDrawer);
  $("#scrim").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#drawer").hidden) closeDrawer();
    if (e.key === "Tab" && !$("#drawer").hidden) {
      const f = [
        ...$("#drawer").querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
        e.preventDefault();
        f[0].focus();
      }
    }
  });
  /* Theme: follow the OS unless the reader (or the host page) has set data-theme on <html>. */
  const root = document.documentElement,
    darkMQ = matchMedia("(prefers-color-scheme: dark)");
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
      localStorage.setItem("setd1b-theme", next);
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
})();
