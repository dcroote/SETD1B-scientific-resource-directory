import type { Catalog } from "./catalog.ts";
import { eligibleUses } from "./evidence.ts";
import { html, type Html, type HtmlValue } from "./html.ts";
import { TOOL_KIND, titleOf } from "./presentation.ts";
import type { Resource } from "./types.ts";

export function searchText(r: Resource, catalog: Catalog) {
  const fields: (string | number | undefined)[] = [
    titleOf(r),
    ...r.species,
    r.year,
    ...r.areas.map((id) => catalog.area(id).name),
    ...r.refs.flatMap((id) => {
      const pub = catalog.citation(id);
      return [pub.au, ...pub.authors];
    }),
    ...eligibleUses(r).flatMap((use) => [
      use.au,
      use.lab,
      use.app,
      use.sample,
      use.pmid,
      use.doi,
    ]),
  ];
  if ("what" in r) fields.push(r.what);
  if ("where" in r) fields.push(r.where, r.note);
  if ("links" in r && r.links)
    fields.push(...r.links.map((link) => link.label));
  if ("contacts" in r && r.contacts) fields.push(...r.contacts.flat());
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
        catalog.taxonomy.paperGroups[r.group].name,
        r.alias,
        r.lang,
        r.milestone,
        ...(r.variants ?? []),
        ...r.authors,
      );
      break;
    case "cell-line":
    case "organism":
      fields.push(r.keywords, r.holder, r.caveat, r.confirm);
      break;
    case "antibody":
      fields.push(
        r.usedIn,
        r.host,
        r.apps,
        r.react,
        r.vendorVal,
        r.usesNote,
        r.rrid && `RRID:${r.rrid}`,
      );
      break;
    case "reagent":
      fields.push(catalog.taxonomy.reagentClasses[r.rclass]);
      break;
    case "tool":
      fields.push(TOOL_KIND[r.kind]);
      break;
  }
  return fields.filter(Boolean).join(" ").toLowerCase();
}

export function createQuery(input: string) {
  const text = input.trim();
  const terms = [...new Set(text.toLowerCase().split(/\s+/).filter(Boolean))];
  const visibleTerms = terms
    .filter((term) => term.length > 1)
    .sort((a, b) => b.length - a.length);
  const pattern = visibleTerms.length
    ? new RegExp(
        visibleTerms
          .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join("|"),
        "gi",
      )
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
