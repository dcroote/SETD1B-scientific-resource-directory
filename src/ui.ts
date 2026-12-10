import type { Catalog } from "./catalog.ts";
import type { Evidence } from "./evidence.ts";
import { html, joinHtml, raw, type Html, type HtmlValue } from "./html.ts";
import {
  TYPE_LABEL,
  isExperimentalModel,
  titleOf,
  typeLabel,
} from "./presentation.ts";
import type { Resource } from "./types.ts";

export const MAX_COMPARE = 4;

export const displayTitle = (r: Resource): Html =>
  isExperimentalModel(r) ? raw(r.name) : html`${titleOf(r)}`;

export const compareButtonLabel = (selected: boolean) =>
  selected ? "Remove from comparison" : "Add to comparison";

export function evidenceChip(e: Evidence): Html {
  return html`<span class="ev ev${e.score}"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span>${e.label}</span></span>`;
}

export function applicationBadges(e: Evidence): Html {
  const published = e.applications.filter((a) => a.level === "published");
  const reported = e.applications.filter((a) => a.level === "reported");
  if (!published.length && !reported.length) return html``;
  return html`<span class="apps">${published.map(
    ({ app }) =>
      html`<span class="app ok" title="Published use in a paper: ${app}">${app}</span>`,
  )}${reported.map(
    ({ app }) =>
      html`<span class="app" title="Reported, not verified: ${app}">${app}</span>`,
  )}</span>`;
}

export function externalLink(
  url: string,
  content: HtmlValue,
  cls?: string,
): Html {
  return cls
    ? html`<a class="${cls}" href="${url}" target="_blank" rel="noopener">${content}</a>`
    : html`<a href="${url}" target="_blank" rel="noopener">${content}</a>`;
}

export function typeBadge(r: Resource, withKind = false): Html {
  return html`<span class="typelabel t-${r.type}">${withKind ? typeLabel(r) : TYPE_LABEL[r.type]}</span>`;
}

export function areaChips(r: Resource, catalog: Catalog): Html {
  return joinHtml(
    r.areas.map(
      (id) => html`<span class="chip">${catalog.area(id).short}</span>`,
    ),
    " ",
  );
}
