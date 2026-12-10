import type { Catalog } from "./catalog.ts";
import type { Facet, FacetKey, Facets, FilterChip } from "./facets.ts";
import { html, joinHtml, raw, type Html, type HtmlValue } from "./html.ts";
import {
  accessFor,
  isExperimentalModel,
  publicationAuthors,
  shortCitation,
  speciesNote,
  titleOf,
} from "./presentation.ts";
import type { Query } from "./search.ts";
import type { Access, Resource, ResourceOf } from "./types.ts";
import {
  MAX_COMPARE,
  applicationBadges,
  areaChips,
  evidenceChip,
  typeBadge,
} from "./ui.ts";

const ACCESS_PILL: Record<Access, string> = {
  repository: "repo",
  vendor: "vendor",
  open: "open",
  clinician: "vendor",
  authors: "authors",
};

interface TabView {
  readonly id: string;
  readonly name: string;
  readonly count: number;
  readonly selected: boolean;
}

function htmlTitle(r: Resource, hl: Query["highlight"]): Html {
  if (isExperimentalModel(r)) return raw(r.name);
  if (r.type === "antibody")
    return html`${hl(r.brand)} anti-${hl(r.antigen)} <span class="mono">${hl(r.name)}</span>`;
  return hl(titleOf(r));
}

function authorLine(
  { authors, au }: ResourceOf<"paper">,
  query: Query,
): HtmlValue {
  const hl = query.highlight;
  if (!authors.length) return hl(au);
  if (authors.length <= 3) return hl(authors.join(", "));
  const extra = authors.slice(1, -1).filter(query.matchesName);
  return html`${hl(authors[0] ?? au)}, …, ${hl(authors.at(-1) ?? au)} <span class="mono">(${authors.length} authors)</span>${
    extra.length
      ? html` · also ${joinHtml(extra.slice(0, 3).map(hl), ", ")}`
      : ""
  }`;
}

function refAuthorHit(r: Resource, catalog: Catalog, query: Query): HtmlValue {
  if (!query.text || !r.refs.length) return "";
  const names = [
    ...new Set(
      r.refs.flatMap((id) => publicationAuthors(catalog.citation(id))),
    ),
  ].filter(query.matchesName);
  return (
    names.length > 0 &&
    html`author match: ${joinHtml(names.slice(0, 3).map(query.highlight), ", ")}`
  );
}

function metaOf(r: Resource, catalog: Catalog, query: Query): HtmlValue {
  const hl = query.highlight;
  if (r.type === "paper")
    return joinHtml(
      [
        authorLine(r, query),
        html`<i>${r.jr}</i>`,
        html`<span class="mono">${r.pmid === undefined ? `DOI ${r.doi}` : `PMID ${r.pmid}`}</span>`,
        r.lang && html`in ${hl(r.lang)}`,
        r.nrep && hl(r.nrep),
      ],
      " · ",
    );
  if (isExperimentalModel(r))
    return joinHtml(
      [
        hl(r.what),
        r.refs.length > 0 &&
          html`described in ${joinHtml(r.refs.map(catalog.citation).map(shortCitation), ", ")}`,
        refAuthorHit(r, catalog, query),
      ],
      " · ",
    );
  if (r.type === "antibody")
    return joinHtml(
      [
        hl(r.target ? catalog.site.targetAntibodyLabel : r.host),
        r.apps && html`vendor-listed ${hl(r.apps)}`,
        r.react && !r.target && html`reacts with ${hl(r.react)}`,
        r.usedIn && html`used in ${hl(r.usedIn)}`,
      ],
      " · ",
    );
  return hl(r.what);
}

function speciesCell(r: Resource): Html {
  if (!r.species.length) return html``;
  const note = speciesNote(r);
  return html`${r.species.join(", ")}${note ? html`<span class="spn">${note}</span>` : ""}`;
}

function accessCell(r: Resource): Html {
  const access = accessFor(r);
  return html`<span class="stack">${
    access
      ? html`<span class="pill ${ACCESS_PILL[access.id]}">${access.short}</span>`
      : ""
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

export function tabsHtml(tabs: readonly TabView[]): Html {
  return html`${tabs.map((t) => {
    const cls = t.id === "gap" ? "tab gap" : "tab";
    return html`<button type="button" class="${cls}" role="tab" id="tab-${t.id}" aria-selected="${t.selected ? "true" : "false"}" aria-controls="panel" tabindex="${t.selected ? 0 : -1}" data-type="${t.id}"><span class="lbl">${t.name}</span> <span class="n">${t.count}</span></button>`;
  })}`;
}

function facetOptionsHtml(
  key: FacetKey,
  facet: Facet,
  available: ReadonlySet<string>,
  selected: ReadonlySet<string>,
  matching: readonly Resource[],
): Html {
  return html`${facet.options
    .filter((opt) => selected.has(opt.id) || available.has(opt.id))
    .map((opt) => {
      const n = matching.filter((r) => facet.values(r).includes(opt.id)).length;
      return html`<label class="${n ? "opt" : "opt zero"}"><input type="checkbox" data-key="${key}" value="${opt.id}"${selected.has(opt.id) ? " checked" : ""}>${opt.name}<span class="n">${n}</span></label>`;
    })}`;
}

export function facetFieldsetsHtml(
  facets: Facets,
  activeFacets: readonly FacetKey[],
  available: Readonly<Record<FacetKey, ReadonlySet<string>>>,
  filters: Readonly<Record<FacetKey, ReadonlySet<string>>>,
  matchingFor: (key: FacetKey) => readonly Resource[],
): Html {
  return html`${activeFacets.map(
    (key) =>
      html`<fieldset id="fs-${key}"><legend class="eyebrow">${facets[key].label}</legend><div id="f-${key}">${facetOptionsHtml(
        key,
        facets[key],
        available[key],
        filters[key],
        matchingFor(key),
      )}</div></fieldset>`,
  )}`;
}

export function rowsHtml(
  rows: readonly Resource[],
  catalog: Catalog,
  query: Query,
  picked: ReadonlyMap<string, Resource>,
): Html {
  if (!rows.length) {
    return html`<tr class="empty"><td colspan="7"><strong>No resources match.</strong> Try a shorter search or clear the filters.</td></tr>`;
  }
  const hl = query.highlight;
  return html`${rows.map((r) => {
    const selected = picked.has(r.id);
    const full = picked.size >= MAX_COMPARE && !selected;
    const cells = html`
      <td class="ck"><input type="checkbox" id="ck-${r.id}" data-pick="${r.id}"${selected ? " checked" : ""}${full ? " disabled" : ""} aria-label="Add to comparison: ${titleOf(r).slice(0, 80)}"></td>
      <td class="col-resource">${typeBadge(r, true)}<br><button type="button" class="ttl" data-open="${r.id}" aria-haspopup="dialog">${htmlTitle(r, hl)}</button><span class="meta">${metaOf(r, catalog, query)}</span></td>
      <td class="spc">${speciesCell(r)}</td>
      <td class="col-areas"><span class="areas">${areaChips(r, catalog)}</span></td>
      <td class="yr">${r.year}</td>
      <td class="evcell">${r.evidence ? [evidenceChip(r.evidence), applicationBadges(r.evidence)] : ""}</td>
      <td class="col-access">${accessCell(r)}</td>`;
    return selected
      ? html`<tr class="picked">${cells}</tr>`
      : html`<tr>${cells}</tr>`;
  })}`;
}

export function chipsHtml(chips: readonly FilterChip[]): Html {
  return html`${chips.map(
    (c) =>
      html`<button type="button" class="achip" data-k="${c.key}" data-v="${c.value}" aria-label="Remove filter ${c.label}">${c.label}<span aria-hidden="true">×</span></button>`,
  )}`;
}

export function trayHtml(picked: ReadonlyMap<string, Resource>): Html {
  return html`${[...picked.values()].map(
    (r) =>
      html`<span class="pick"><span>${titleOf(r)}</span><button type="button" data-unpick="${r.id}" aria-label="Remove ${titleOf(r).slice(0, 60)} from comparison">×</button></span>`,
  )}`;
}
