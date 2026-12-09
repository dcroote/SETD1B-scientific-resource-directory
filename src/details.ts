import type { Catalog } from "./catalog.ts";
import { USE_STATUS } from "./evidence.ts";
import { html, joinHtml, type Html, type HtmlValue } from "./html.ts";
import {
  applicationBadges,
  evidenceChip,
  accessFor,
  displayTitle,
  isExperimentalModel,
  isReview,
  TYPE_LABEL,
  type DirectoryRow,
} from "./presentation.ts";
import type { Query } from "./search.ts";
import type { Contact, Paper, Resource, SiteConfig, Use } from "./types.ts";

const relList = (items: Resource[]) =>
  html`<ul>${items.map(
    (x) =>
      html`<li><button type="button" data-open="${x.id}"><span class="typelabel t-${x.type}">${TYPE_LABEL[x.type]}</span><span class="rt">${displayTitle(x)}</span></button></li>`,
  )}</ul>`;
function fullAuthors(r: Paper, hl: Query["highlight"]): HtmlValue {
  const a = r.authors;
  if (!a.length) return "No authors listed";
  if (a.length <= 12) return joinHtml(a.map(hl), ", ");
  return html`${joinHtml(a.slice(0, 8).map(hl), ", ")}, … ${hl(a.at(-1) ?? "")}<details class="more"><summary>Show all ${a.length} authors</summary><p>${joinHtml(a.map(hl), ", ")}</p></details>`;
}
function contactList(cs: Contact[]) {
  return html`<span class="contacts">${cs.map(
    ([n, e]) =>
      html`<span class="contact"><span>${n}</span> <span class="mono email">${e}</span><button type="button" class="copy" data-copy="${e}" aria-label="Copy ${e}">Copy</button></span>`,
  )}</span>`;
}
function detailFacts(r: Resource, catalog: Catalog, hl: Query["highlight"]) {
  const facts: [label: string, value: HtmlValue][] = [];
  if (r.type === "paper") {
    const lastAuthor = r.authors.at(-1);
    facts.push(
      ["Authors", fullAuthors(r, hl)],
      [
        "Last author",
        r.authors.length > 1 && lastAuthor ? hl(lastAuthor) : "—",
      ],
      ["Journal", html`<i>${r.jr}</i>`],
      ["Year", r.year],
      [
        r.pmid === null ? "DOI" : "PMID",
        html`<span class="mono">${r.pmid ?? r.doi}</span>`,
      ],
      ["Study type", r.kind || catalog.taxonomy.paperGroups[r.group].name],
    );
    if (r.milestone) facts.push(["Milestone", hl(r.milestone)]);
    if (r.nrep) facts.push(["Individuals reported", hl(r.nrep)]);
    if (r.inst) facts.push(["Institution", r.inst]);
    if (r.contacts?.length)
      facts.push(["Corresponding author", contactList(r.contacts)]);
    if (r.variants)
      facts.push([
        "Variants as published",
        html`<ul class="vlist">${r.variants.map((v) => html`<li>${hl(v)}</li>`)}</ul>`,
      ]);
    if (r.data) facts.push(["Data availability", hl(r.data)]);
    if (r.notes) facts.push(["Notes", hl(r.notes)]);
    if (r.citedBy) facts.push(["Found via", `Cited in ${r.citedBy}`]);
    if (r.lang) facts.push(["Language", r.lang]);
    if (r.alias)
      facts.push([
        "Indexed as",
        html`<span class="mono">${r.alias}</span> (older gene name)`,
      ]);
    if (r.species.length)
      facts.push([
        isReview(r) ? "Species covered" : "Species studied",
        r.species.join(", "),
      ]);
    facts.push([
      "Curation",
      r.fulltext === true
        ? "Full text reviewed"
        : r.fulltext === "partial"
          ? "Full text partly readable"
          : "Title and abstract only",
    ]);
  } else if (isExperimentalModel(r)) {
    facts.push(["What it is", r.what]);
    if (r.refs.length) {
      const authors = r.refs
        .flatMap((id) => catalog.citation(id).authors.slice(-1))
        .filter(Boolean);
      facts.push([
        "Senior authors",
        joinHtml([...new Set(authors)].map(hl), ", "),
      ]);
    }
    if (r.access === "repository")
      facts.push(["Allele", html`<span class="mono">${r.plain}</span>`]);
    if (r.holder) facts.push(["Held by", r.holder]);
    if (r.note) facts.push(["Notes", hl(r.note)]);
  } else if (r.type === "antibody") {
    facts.push(
      ["Catalog no.", html`<span class="mono">${r.name}</span>`],
      ["Brand", r.brand],
      ["Host", r.host],
      [
        "Applications",
        html`${r.apps} <span class="muted">(listed by vendor)</span>`,
      ],
      ["Reacts with", r.react],
    );
    if (r.rrid)
      facts.push([
        "RRID",
        html`<a class="mono" href="https://www.antibodyregistry.org/${encodeURIComponent(r.rrid)}" target="_blank" rel="noopener">RRID:${r.rrid}</a>`,
      ]);
    if (r.target) facts.push(["Target", r.target]);
    if (r.usedIn) facts.push(["Used in", r.usedIn]);
  } else if (r.type !== "gap") {
    facts.push(["What it is", hl(r.what)]);
    if (r.where) facts.push(["Where", r.where]);
    if (r.note) facts.push(["Notes", hl(r.note)]);
  }
  if ("links" in r && r.links?.length)
    facts.push([
      "Sources and files",
      html`<ul class="vlist">${r.links.map(
        ({ label, url }) =>
          html`<li><a href="${url}" target="_blank" rel="noopener">${label}</a></li>`,
      )}</ul>`,
    ]);
  if (r.areas.length)
    facts.push([
      "Research area",
      joinHtml(
        r.areas.map(
          (a) => html`<span class="chip">${catalog.area(a).short}</span>`,
        ),
        " ",
      ),
    ]);
  return facts;
}

function accessButton(url: string, label: string): Html {
  return html`<a class="btn" href="${url}" target="_blank" rel="noopener">${label}</a>`;
}

function accessBox(
  r: Exclude<Resource, { type: "gap" }>,
  catalog: Catalog,
): { heading: string; how: string; body?: HtmlValue; button?: HtmlValue } {
  if (r.type === "paper") {
    const [how, label] =
      r.pmid === null
        ? ["Not indexed in PubMed. Open it by DOI.", "Open by DOI"]
        : [
            "Abstract on PubMed; full-text access depends on the journal.",
            "Open on PubMed",
          ];
    return { heading: "Read it", how, button: accessButton(r.url, label) };
  }
  const access = accessFor(r)?.name ?? "";
  const how = [access, r.where].filter(Boolean).join(": ");
  const button = r.url
    ? accessButton(
        r.url,
        r.access === "authors"
          ? "Read the source"
          : `Go to ${r.where || "source"}`,
      )
    : "";
  if (r.type === "patient" && r.contacts?.length) {
    return {
      heading: "How to reach them",
      how,
      body: contactList(r.contacts),
      button,
    };
  }
  if (r.access === "authors" && r.refs.length) {
    return {
      heading: "How to get it",
      how: "Contact the corresponding author of:",
      body: r.refs
        .map(catalog.citation)
        .map(
          (p) =>
            html`<a href="${p.url}" target="_blank" rel="noopener">${p.au} ${p.year}, <i>${p.jr}</i></a>`,
        ),
    };
  }
  return {
    heading: "How to get it",
    how: r.access === "authors" ? r.where || access : how,
    button,
  };
}

function accessHtml(r: Resource, catalog: Catalog): Html {
  if (r.type === "gap") {
    return html`<div class="gapnote"><strong>Open need.</strong> ${r.what}</div>${
      r.url ? accessButton(r.url, r.urlLabel || "See the empty search") : ""
    }`;
  }
  const { heading, how, body, button } = accessBox(r, catalog);
  const notes = isExperimentalModel(r)
    ? [
        r.confirm === true
          ? "Model type still to be confirmed from the paper’s methods."
          : r.confirm,
        r.caveat,
      ].map((note) => (note ? html`<span class="note-sm">${note}</span>` : ""))
    : [];
  return html`<div class="getit"><span class="eyebrow">${heading}</span>${
    how ? html`<span class="how">${how}</span>` : ""
  }${body}${button}${notes}</div>`;
}

function useRow(u: Use, site: SiteConfig) {
  const url = u.pmid
    ? `https://pubmed.ncbi.nlm.nih.gov/${u.pmid}/`
    : u.url || (u.doi && `https://doi.org/${u.doi}`);
  const cite = u.year ? `${u.au} ${u.year}` : u.au;
  const publication = url
    ? html`<a href="${url}" target="_blank" rel="noopener">${cite}</a>`
    : cite;
  const status = USE_STATUS[u.status];
  const usage = joinHtml(
    [
      u.app,
      u.sample ? html`<span class="src">${u.sample}</span>` : "",
      u.note ? html`<span class="src">${u.note}</span>` : "",
    ],
    html`<br>`,
  );
  return html`<tr>
    <td>${publication}<br><i>${u.jr}</i><br><span class="st ${status.cls}">${status.label}</span>${u.aboutGene ? html`<br><span class="src">Studies ${site.gene} directly</span>` : ""}</td>
    <td>${usage}</td>
    <td>${u.lab ? html`${u.lab}<br>` : ""}<span class="src">${u.src}</span></td>
  </tr>`;
}

function evidenceHtml(r: DirectoryRow, site: SiteConfig) {
  const e = r.evidence;
  if (!e) return html``;
  const antibody = r.type === "antibody" ? r : undefined;
  const rows = e.uses.map((u) => useRow(u, site));
  return html`<section class="evidence" aria-labelledby="ev-h"><h3 id="ev-h">Evidence of use</h3><div>${evidenceChip(e)}${applicationBadges(e)}</div><p>${e.explanation}</p>${
    antibody?.vendorCites
      ? html`<p class="src muted">Vendor lists <strong>${antibody.vendorCites}</strong> publications</p>`
      : ""
  }${
    rows.length
      ? html`<div class="scroll-x"><table class="uses"><thead><tr><th scope="col">Publication · status</th><th scope="col">Used for</th><th scope="col">Lab · source</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : ""
  }${antibody?.usesNote ? html`<p class="src muted">${antibody.usesNote}</p>` : ""}${
    r.type === "antibody" && (r.apps || r.vendorVal)
      ? html`<div class="vclaim"><strong>Vendor-reported, not independently checked.</strong> ${r.apps ? `Tested applications: ${r.apps}. ` : ""}${r.vendorVal ?? ""}</div>`
      : ""
  }</section>`;
}

export function detailHtml(
  r: DirectoryRow,
  catalog: Catalog,
  query: Query,
  picked: boolean,
): Html {
  const facts = detailFacts(r, catalog, query.highlight);
  const rel = catalog.relatedTo(r);
  return html`<h2 id="d-title">${displayTitle(r)}</h2>${accessHtml(r, catalog)}${evidenceHtml(r, catalog.site)}
    <dl class="facts">${facts.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>
    <button type="button" class="clear self-start" data-pick-toggle="${r.id}">${picked ? "Remove from comparison" : "Add to comparison"}</button>
    ${rel.linked.length ? html`<div class="related"><h3>Linked by the same paper</h3>${relList(rel.linked)}</div>` : ""}
    ${rel.same.length ? html`<div class="related"><h3>Other resources in this area</h3>${relList(rel.same)}</div>` : ""}`;
}
