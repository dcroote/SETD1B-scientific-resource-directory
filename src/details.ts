import type { Catalog } from "./catalog.ts";
import { USE_STATUS, type Evidence } from "./evidence.ts";
import {
  applicationBadges,
  evidenceChip,
  accessFor,
  displayTitle,
  esc,
  isReview,
  TYPE_LABEL,
  type DirectoryRow,
} from "./presentation.ts";
import type { Query } from "./search.ts";
import type { Contact, Paper, Resource, Use } from "./types.ts";

const relList = (items: Resource[]) =>
  `<ul>${items.map((x) => `<li><button type="button" data-open="${x.id}"><span class="typelabel t-${x.type}">${TYPE_LABEL[x.type]}</span><span class="rt">${displayTitle(x)}</span></button></li>`).join("")}</ul>`;
function fullAuthors(r: Paper, hl: Query["highlight"]) {
  const a = r.authors;
  if (!a.length) return "No authors listed";
  if (a.length <= 12) return a.map(hl).join(", ");
  return `${a.slice(0, 8).map(hl).join(", ")}, … ${hl(a.at(-1) ?? "")}<details class="more"><summary>Show all ${a.length} authors</summary><p>${a.map(hl).join(", ")}</p></details>`;
}
function contactList(cs: Contact[]) {
  return `<span class="contacts">${cs.map(([n, e]) => `<span class="contact"><span>${esc(n)}</span> <span class="mono email">${esc(e)}</span><button type="button" class="copy" data-copy="${esc(e)}" aria-label="Copy ${esc(e)}">Copy</button></span>`).join("")}</span>`;
}
function detailFacts(r: Resource, catalog: Catalog, hl: Query["highlight"]) {
  const facts: [label: string, value: string | number][] = [];
  if (r.type === "paper") {
    const lastAuthor = r.authors.at(-1);
    facts.push(
      ["Authors", fullAuthors(r, hl)],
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
      ["Study type", esc(r.kind || catalog.taxonomy.paperGroups[r.group].name)],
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
        .flatMap((id) => catalog.citation(id).authors.slice(-1))
        .filter(Boolean);
      facts.push(["Senior authors", [...new Set(authors)].map(hl).join(", ")]);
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
    if (r.type === "service" && r.contacts)
      facts.push(["Contact", contactList(r.contacts)]);
    if (r.note) facts.push(["Notes", hl(r.note)]);
  }
  if (r.areas.length)
    facts.push([
      "Research area",
      r.areas
        .map((a) => `<span class="chip">${catalog.area(a).short}</span>`)
        .join(" "),
    ]);
  return facts;
}
function accessHtml(r: Resource, catalog: Catalog) {
  const access = accessFor(r);
  const confirm = r.type === "model" ? r.confirm : undefined;
  const caveat = r.type === "model" ? r.caveat : undefined;
  if (r.type === "gap")
    return `<div class="gapnote"><strong>Open need.</strong> ${esc(r.what)}</div>${r.url ? `<a class="btn" href="${r.url}" target="_blank" rel="noopener">${esc(r.urlLabel || "See the empty search")}</a>` : ""}`;
  else if (r.type === "service" && r.contacts)
    return `<div class="getit"><span class="eyebrow">How to reach them</span>${contactList(r.contacts)}<a class="btn" href="${r.url}" target="_blank" rel="noopener">Read the source</a></div>`;
  else if (r.type === "paper" && !r.pmid)
    return `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Not indexed in PubMed. Open it by DOI.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open by DOI</a></div>`;
  else if (r.type === "paper")
    return `<div class="getit"><span class="eyebrow">Read it</span><span class="how">Abstract on PubMed; full-text access depends on the journal.</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Open on PubMed</a></div>`;
  else if (r.access === "authors")
    return `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">Contact the corresponding author of:</span>${r.refs
      .map(catalog.citation)
      .map(
        (p) =>
          `<a href="${p.url}" target="_blank" rel="noopener">${esc(p.au)} ${p.year}, <i>${esc(p.jr)}</i></a>`,
      )
      .join(
        "",
      )}${confirm ? `<span class="note-sm">${esc(confirm === true ? "Model type still to be confirmed from the paper’s methods." : confirm)}</span>` : ""}${caveat ? `<span class="note-sm">${esc(caveat)}</span>` : ""}</div>`;
  else
    return `<div class="getit"><span class="eyebrow">How to get it</span><span class="how">${access ? access.name + ": " : ""}${esc(r.where || "")}</span><a class="btn" href="${r.url}" target="_blank" rel="noopener">Go to ${esc(r.where || "source")}</a></div>`;
}

function useRow(u: Use, isAntibody: boolean) {
  const url = u.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${u.pmid}/` : u.url;
  const publication = url
    ? `<a href="${url}" target="_blank" rel="noopener">${esc(u.au)} ${u.year || ""}</a>`
    : esc(u.au);
  const status = u.flag
    ? { cls: "st-no", label: "Excluded from evidence" }
    : USE_STATUS[u.status];
  const validation = isAntibody
    ? u.status === "verified"
      ? "Knockdown/knockout confirmed with this antibody"
      : "Knockdown/knockout validation claimed by vendor"
    : u.status === "verified"
      ? "Knockdown/knockout confirmed"
      : "Knockdown/knockout reported";
  return `<tr><td>${publication}<br><i>${esc(u.jr)}</i><br><span class="st ${status.cls}">${status.label}</span></td><td>${esc(u.app)}${u.sample ? `<br><span class="src">${esc(u.sample)}</span>` : ""}${u.ko && !u.flag ? `<br><span class="ko">${validation}</span>` : ""}${u.note ? `<br><span class="src">${esc(u.note)}</span>` : ""}${u.flag ? `<span class="warn">⚠ ${esc(u.flag)}</span>` : ""}</td><td>${u.lab ? esc(u.lab) + "<br>" : ""}<span class="src">${esc(u.src)}</span></td></tr>`;
}

function evidenceHtml(r: Resource, e: Evidence | null, gene: string) {
  if (!e) return "";
  const antibody = r.type === "antibody" ? r : undefined;
  const rows = e.uses.map((use) => useRow(use, !!antibody)).join("");
  const counts = [
    antibody?.citeab !== undefined
      ? `CiteAb: <strong>${antibody.citeab}</strong> citation${antibody.citeab === 1 ? "" : "s"}${antibody.citedApps ? ` (applications cited: ${esc(antibody.citedApps)}${antibody.excludedCitedApps ? `; excluded after source check: ${esc(antibody.excludedCitedApps)}` : ""})` : ""}`
      : "",
    antibody?.vendorCites
      ? `Vendor lists <strong>${antibody.vendorCites}</strong> publications`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return `<section class="evidence" aria-labelledby="ev-h"><h3 id="ev-h">Evidence of use</h3><div>${evidenceChip(e, false)}${applicationBadges(e)}</div><p>${esc(e.explanation)}</p>${counts ? `<p class="src muted">${counts}</p>` : ""}${rows ? `<div class="scroll-x"><table class="uses"><thead><tr><th scope="col">Publication · status</th><th scope="col">Used for</th><th scope="col">Lab · source</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}${antibody?.usesNote ? `<p class="src muted">${esc(antibody.usesNote)}</p>` : ""}${r.type === "antibody" && (r.apps || r.vendorVal) ? `<div class="vclaim"><strong>Vendor-reported, not independently checked.</strong> ${r.apps ? "Tested applications: " + esc(r.apps) + ". " : ""}${r.vendorVal ? esc(r.vendorVal) : ""}</div>` : ""}${antibody?.citeab ? `<a href="${r.url && r.url.includes("citeab") ? r.url : `https://www.citeab.com/antibodies/search?q=${encodeURIComponent(gene)}`}" target="_blank" rel="noopener">See citations on CiteAb</a>` : ""}</section>`;
}

export function detailHtml(
  r: DirectoryRow,
  catalog: Catalog,
  query: Query,
  picked: boolean,
) {
  const facts = detailFacts(r, catalog, query.highlight);
  const rel = catalog.relatedTo(r);
  return `<h2 id="d-title">${displayTitle(r)}</h2>${accessHtml(r, catalog)}${evidenceHtml(r, r.evidence, catalog.site.gene)}
    <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    <button type="button" class="clear self-start" data-pick-toggle="${r.id}">${picked ? "Remove from comparison" : "Add to comparison"}</button>
    ${rel.linked.length ? `<div class="related"><h3>Linked by the same paper</h3>${relList(rel.linked)}</div>` : ""}
    ${rel.same.length ? `<div class="related"><h3>Other resources in this area</h3>${relList(rel.same)}</div>` : ""}`;
}
