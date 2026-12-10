import type { Catalog } from "./catalog.ts";
import { USE_STATUS } from "./evidence.ts";
import { html, joinHtml, type Html, type HtmlValue } from "./html.ts";
import {
  accessDescription,
  accessFor,
  isExperimentalModel,
  isReview,
  publicationUrl,
  rridUrl,
  strip,
  studyType,
} from "./presentation.ts";
import type { Query } from "./search.ts";
import type {
  Contact,
  Resource,
  ResourceOf,
  SiteConfig,
  Use,
  UseStatus,
} from "./types.ts";
import {
  applicationBadges,
  areaChips,
  compareButtonLabel,
  displayTitle,
  evidenceChip,
  externalLink,
  typeBadge,
} from "./ui.ts";

const USE_STATUS_CLS: Record<UseStatus, string> = {
  verified: "st-ok",
  partial: "st-mid",
  listed: "st-mid",
  abstract: "st-mid",
  unchecked: "st-no",
  excluded: "st-no",
};

type Fact = readonly [label: string, value: HtmlValue];

function relatedSection(heading: string, items: readonly Resource[]): Html {
  if (!items.length) return html``;
  return html`<div class="related"><h3>${heading}</h3><ul>${items.map(
    (x) =>
      html`<li><button type="button" data-open="${x.id}">${typeBadge(x)}<span class="rt">${displayTitle(x)}</span></button></li>`,
  )}</ul></div>`;
}

function fullAuthors(
  { authors, au }: ResourceOf<"paper">,
  hl: Query["highlight"],
): HtmlValue {
  if (!authors.length) return au ? hl(au) : "—";
  if (authors.length <= 12) return joinHtml(authors.map(hl), ", ");
  return html`${joinHtml(authors.slice(0, 8).map(hl), ", ")}, … ${hl(authors.at(-1) ?? au)}<details class="more"><summary>Show all ${authors.length} authors</summary><p>${joinHtml(authors.map(hl), ", ")}</p></details>`;
}

function contactList(cs: readonly Contact[]): Html {
  return html`<span class="contacts">${cs.map(
    ([n, e]) =>
      html`<span class="contact"><span>${n}</span> <span class="mono email">${e}</span><button type="button" class="copy" data-copy="${e}" aria-label="Copy ${e}">Copy</button></span>`,
  )}</span>`;
}

function paperFacts(
  r: ResourceOf<"paper">,
  catalog: Catalog,
  hl: Query["highlight"],
): Fact[] {
  const lastAuthor = r.authors.at(-1);
  const facts: Fact[] = [
    ["Authors", fullAuthors(r, hl)],
    ["Last author", r.authors.length > 1 && lastAuthor ? hl(lastAuthor) : "—"],
    ["Journal", html`<i>${r.jr}</i>`],
    ["Year", r.year],
    [
      r.pmid === undefined ? "DOI" : "PMID",
      html`<span class="mono">${r.pmid ?? r.doi}</span>`,
    ],
    ["Study type", studyType(r, catalog.taxonomy)],
  ];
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
    r.fulltext === "full"
      ? "Full text reviewed"
      : r.fulltext === "partial"
        ? "Full text partly readable"
        : "Title and abstract only",
  ]);
  return facts;
}

function modelFacts(
  r: ResourceOf<"cell-line" | "organism">,
  catalog: Catalog,
  hl: Query["highlight"],
): Fact[] {
  const facts: Fact[] = [["What it is", hl(r.what)]];
  const authors = [
    ...new Set(
      r.refs
        .flatMap((id) => catalog.citation(id).authors.slice(-1))
        .filter(Boolean),
    ),
  ];
  if (authors.length)
    facts.push(["Senior authors", joinHtml(authors.map(hl), ", ")]);
  if (r.access === "repository")
    facts.push(["Allele", html`<span class="mono">${strip(r.name)}</span>`]);
  if (r.holder) facts.push(["Held by", r.holder]);
  if (r.note) facts.push(["Notes", hl(r.note)]);
  return facts;
}

function antibodyFacts(
  r: ResourceOf<"antibody">,
  hl: Query["highlight"],
): Fact[] {
  const facts: Fact[] = [
    ["Catalog no.", html`<span class="mono">${r.name}</span>`],
    ["Brand", r.brand],
    ["Host", hl(r.host)],
    [
      "Applications",
      html`${hl(r.apps)} <span class="muted">(listed by vendor)</span>`,
    ],
    ["Reacts with", hl(r.react)],
  ];
  if (r.rrid)
    facts.push([
      "RRID",
      externalLink(rridUrl(r.rrid), `RRID:${r.rrid}`, "mono"),
    ]);
  if (r.target) facts.push(["Target", hl(r.target)]);
  if (r.usedIn) facts.push(["Used in", hl(r.usedIn)]);
  return facts;
}

function listedFacts(
  r: ResourceOf<"dataset" | "reagent" | "tool" | "patient">,
  hl: Query["highlight"],
): Fact[] {
  const facts: Fact[] = [["What it is", hl(r.what)]];
  if (r.where) facts.push(["Where", r.where]);
  if (r.note) facts.push(["Notes", hl(r.note)]);
  return facts;
}

function detailFacts(
  r: Resource,
  catalog: Catalog,
  hl: Query["highlight"],
): Fact[] {
  let facts: Fact[];
  switch (r.type) {
    case "paper":
      facts = paperFacts(r, catalog, hl);
      break;
    case "cell-line":
    case "organism":
      facts = modelFacts(r, catalog, hl);
      break;
    case "antibody":
      facts = antibodyFacts(r, hl);
      break;
    case "dataset":
    case "reagent":
    case "tool":
    case "patient":
      facts = listedFacts(r, hl);
      break;
    case "gap":
      facts = [];
      break;
  }
  if ("links" in r && r.links?.length)
    facts.push([
      "Sources and files",
      html`<ul class="vlist">${r.links.map(
        ({ label, url }) => html`<li>${externalLink(url, label)}</li>`,
      )}</ul>`,
    ]);
  if (r.areas.length) facts.push(["Research area", areaChips(r, catalog)]);
  return facts;
}

function accessButton(
  r: Exclude<Resource, { type: "paper" | "gap" }>,
): Html | undefined {
  if (!r.url) return undefined;
  const label =
    r.access === "authors" ? "Read the source" : `Go to ${r.where || "source"}`;
  return externalLink(r.url, label, "btn");
}

function accessBox(
  r: Exclude<Resource, { type: "gap" }>,
  catalog: Catalog,
): { heading: string; how: string; body?: HtmlValue; button?: HtmlValue } {
  if (r.type === "paper") {
    const [how, label] =
      r.pmid === undefined
        ? ["Not indexed in PubMed. Open it by DOI.", "Open by DOI"]
        : [
            "Abstract on PubMed; full-text access depends on the journal.",
            "Open on PubMed",
          ];
    return {
      heading: "Read it",
      how,
      button: externalLink(r.url, label, "btn"),
    };
  }
  if (r.type === "patient" && r.contacts?.length) {
    return {
      heading: "How to reach them",
      how: accessDescription(r),
      body: contactList(r.contacts),
      button: accessButton(r),
    };
  }
  if (r.access === "authors" && r.refs.length) {
    return {
      heading: "How to get it",
      how: "Contact the corresponding author of:",
      body: r.refs
        .map(catalog.citation)
        .map((p) =>
          externalLink(p.url, html`${p.au} ${p.year}, <i>${p.jr}</i>`),
        ),
    };
  }
  return {
    heading: "How to get it",
    how:
      r.access === "authors"
        ? r.where.trim() || accessFor(r).name
        : accessDescription(r),
    button: accessButton(r),
  };
}

function accessHtml(r: Resource, catalog: Catalog): Html {
  if (r.type === "gap") {
    return html`<div class="gapnote"><strong>Open need.</strong> ${r.what}</div>${
      r.url
        ? externalLink(r.url, r.urlLabel || "See the empty search", "btn")
        : ""
    }`;
  }
  const { heading, how, body, button } = accessBox(r, catalog);
  const notes = isExperimentalModel(r)
    ? [r.confirm, r.caveat].map((note) =>
        note ? html`<span class="note-sm">${note}</span>` : "",
      )
    : [];
  return html`<div class="getit"><span class="eyebrow">${heading}</span>${
    how ? html`<span class="how">${how}</span>` : ""
  }${body}${button}${notes}</div>`;
}

function useRow(u: Use, site: SiteConfig): Html {
  const url = publicationUrl(u);
  const cite = u.year ? `${u.au} ${u.year}` : u.au;
  const publication = url ? externalLink(url, cite) : cite;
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
    <td>${publication}<br><i>${u.jr}</i><br><span class="st ${USE_STATUS_CLS[u.status]}">${status.label}</span>${u.aboutGene ? html`<br><span class="src">Studies ${site.gene} directly</span>` : ""}</td>
    <td>${usage}</td>
    <td>${u.lab ? html`${u.lab}<br>` : ""}<span class="src">${u.src}</span></td>
  </tr>`;
}

function evidenceHtml(r: Resource, site: SiteConfig): Html {
  const e = r.evidence;
  if (!e) return html``;
  const antibody = r.type === "antibody" ? r : undefined;
  const rows = e.uses.map((u) => useRow(u, site));
  const vendorClaim =
    antibody && (antibody.apps || antibody.vendorVal)
      ? joinHtml(
          [
            antibody.apps && `Tested applications: ${antibody.apps}.`,
            antibody.vendorVal,
          ],
          " ",
        )
      : undefined;
  return html`<section class="evidence" aria-labelledby="ev-h"><h3 id="ev-h">Evidence of use</h3><div>${evidenceChip(e)}${applicationBadges(e)}</div><p>${e.explanation}</p>${
    antibody?.vendorCites
      ? html`<p class="src">Vendor lists <strong>${antibody.vendorCites}</strong> publications</p>`
      : ""
  }${
    rows.length
      ? html`<div class="scroll-x"><table class="uses"><thead><tr><th scope="col">Publication · status</th><th scope="col">Used for</th><th scope="col">Lab · source</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : ""
  }${antibody?.usesNote ? html`<p class="src">${antibody.usesNote}</p>` : ""}${
    vendorClaim
      ? html`<div class="vclaim"><strong>Vendor-reported, not independently checked.</strong> ${vendorClaim}</div>`
      : ""
  }</section>`;
}

export function detailHtml(
  r: Resource,
  catalog: Catalog,
  query: Query,
  picked: boolean,
): Html {
  const facts = detailFacts(r, catalog, query.highlight);
  const rel = catalog.relatedTo(r);
  return html`<h2 id="d-title">${displayTitle(r)}</h2>${accessHtml(r, catalog)}${evidenceHtml(r, catalog.site)}
    <dl class="facts">${facts.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>
    <button type="button" class="clear self-start" data-pick-toggle="${r.id}">${compareButtonLabel(picked)}</button>
    ${relatedSection("Linked by the same paper", rel.linked)}
    ${relatedSection("Other resources in this area", rel.same)}`;
}
