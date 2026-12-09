import type { Catalog } from "./catalog.ts";
import { html, type Html, type HtmlValue } from "./html.ts";
import { titleOf } from "./presentation.ts";
import type { Resource } from "./types.ts";

export function searchText(r: Resource, catalog: Catalog) {
  const fields: (string | number | null | undefined)[] = [
    titleOf(r),
    ...r.species,
    r.year,
    ...r.areas.map((id) => catalog.area(id).name),
    ...r.refs.flatMap((id) => catalog.citation(id).authors),
  ];
  if ("what" in r) fields.push(r.what);
  if ("where" in r) fields.push(r.where, r.note);
  switch (r.type) {
    case "paper":
      fields.push(
        r.au,
        r.doi,
        r.inst,
        r.nrep,
        r.data,
        r.notes,
        r.citedBy,
        r.jr,
        r.pmid,
        r.kind,
        r.alias,
        ...(r.variants ?? []),
        ...r.authors,
        ...(r.contacts ?? []).flat(),
      );
      break;
    case "cell-line":
    case "organism":
      fields.push(r.plain, r.holder);
      break;
    case "antibody":
      fields.push(
        r.target,
        r.usedIn,
        r.brand,
        r.apps,
        r.react,
        r.rrid && `RRID:${r.rrid}`,
      );
      break;
    case "patient":
      fields.push(...(r.contacts ?? []).flat());
      break;
  }
  return fields.filter(Boolean).join(" ").toLowerCase();
}

export function createQuery(input: string) {
  const text = input.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const terms = words.map((word) => word.toLowerCase());
  const visibleTerms = terms.filter((term) => term.length > 1);
  const escapedTerms = words
    .filter((word) => word.length > 1)
    .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = escapedTerms.length
    ? new RegExp(escapedTerms.join("|"), "gi")
    : undefined;
  return {
    text,
    matches: (indexed: string) => terms.every((term) => indexed.includes(term)),
    matchesName: (name: string) =>
      visibleTerms.some((term) => name.toLowerCase().includes(term)),
    highlight: (value: string): Html => {
      if (!pattern) return html`${value}`;
      const parts: HtmlValue[] = [];
      let offset = 0;
      for (const match of value.matchAll(pattern)) {
        parts.push(
          value.slice(offset, match.index),
          html`<mark>${match[0]}</mark>`,
        );
        offset = match.index + match[0].length;
      }
      parts.push(value.slice(offset));
      return html`${parts}`;
    },
  };
}
export type Query = ReturnType<typeof createQuery>;
