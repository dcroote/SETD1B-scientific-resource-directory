import type { Catalog } from "./catalog.ts";
import { APPLICATIONS, type ApplicationEvidence } from "./evidence.ts";
import { html, joinHtml, type Html, type HtmlValue } from "./html.ts";
import {
  accessFor,
  pluralize,
  rridUrl,
  shortCitation,
  speciesNote,
  strip,
  typeLabel,
} from "./presentation.ts";
import type { Contact, Resource, ResourceOf } from "./types.ts";
import { displayTitle, externalLink, typeBadge } from "./ui.ts";

interface Cell {
  readonly html: Html;
  readonly cls?: string;
}

function applicationCell(use?: ApplicationEvidence): Cell {
  if (!use) return { html: html`` };
  switch (use.level) {
    case "published":
      return { html: html`✓ Published (${use.count})`, cls: "yes" };
    case "reported":
      return { html: html`Reported`, cls: "mid" };
    case "vendor":
      return { html: html`Vendor-listed`, cls: "no" };
    case "none":
      return { html: html`No`, cls: "no" };
  }
}

function comparisonRow(label: string, cells: readonly Cell[]): Html {
  if (cells.every((cell) => !cell.html.markup)) return html``;
  const shown = cells.map((cell) =>
    cell.html.markup ? cell : { ...cell, html: html`—` },
  );
  const different =
    new Set(shown.map((cell) => strip(cell.html.markup))).size > 1;
  const cellsHtml = shown.map((cell) =>
    cell.cls
      ? html`<td class="${cell.cls}">${cell.html}</td>`
      : html`<td>${cell.html}</td>`,
  );
  const content = html`<th scope="row">${label}</th>${cellsHtml}`;
  return different
    ? html`<tr class="diff">${content}</tr>`
    : html`<tr>${content}</tr>`;
}

function contactNames(contacts?: readonly Contact[]) {
  return contacts?.map(([name]) => name).join(", ");
}

export function comparisonHtml(
  items: readonly Resource[],
  catalog: Catalog,
): Html {
  const rows: Html[] = [];
  const hasAntibody = items.some((r) => r.type === "antibody");

  function cellField(label: string, value: (r: Resource) => Cell): void {
    rows.push(comparisonRow(label, items.map(value)));
  }

  function field(label: string, value: (r: Resource) => HtmlValue): void {
    cellField(label, (r) => ({ html: html`${value(r)}` }));
  }

  const paperField = (
    label: string,
    value: (p: ResourceOf<"paper">) => HtmlValue,
  ) => field(label, (r) => r.type === "paper" && value(r));

  const antibodyField = (
    label: string,
    value: (a: ResourceOf<"antibody">) => HtmlValue,
  ) => field(label, (r) => r.type === "antibody" && value(r));

  field("Type", typeLabel);
  field("How to get it", (r) => accessFor(r)?.name);
  field("Research area", (r) =>
    r.areas.map((id) => catalog.area(id).short).join(", "),
  );
  field("Year", (r) => r.year);

  paperField("Authors", ({ authors, au }) =>
    !authors.length
      ? au
      : authors.length <= 2
        ? authors.join(", ")
        : `${authors[0] ?? au}, …, ${authors.at(-1) ?? au}`,
  );
  paperField("Journal", (p) => html`<i>${p.jr}</i>`);
  paperField(
    "PMID / DOI",
    (p) =>
      html`<span class="mono">${p.pmid === undefined ? `DOI ${p.doi}` : `PMID ${p.pmid}`}</span>`,
  );
  paperField("Individuals reported", (p) => p.nrep);
  paperField("Institution", (p) => p.inst);
  paperField("Corresponding author", (p) => contactNames(p.contacts));

  field("What it is", (r) => "what" in r && r.what);
  field("Described in", (r) =>
    joinHtml(r.refs.map(catalog.citation).map(shortCitation), ", "),
  );
  field("Species", (r) => {
    if (!r.species.length) return false;
    const note = speciesNote(r);
    return r.species.join(", ") + (note ? ` (${note})` : "");
  });
  field("Evidence of use", (r) => r.evidence?.label);
  field(
    "Verified in full text",
    ({ evidence }) =>
      evidence &&
      `${evidence.verifiedCount} of ${pluralize(evidence.eligibleCount, "eligible use")}`,
  );
  field("Labs using it", (r) => r.evidence?.labs.join("; "));

  antibodyField("Brand", (a) => a.brand);
  antibodyField("Host", (a) => a.host);
  antibodyField("Reacts with", (a) => a.react);
  antibodyField(
    "RRID",
    (a) => a.rrid && externalLink(rridUrl(a.rrid), `RRID:${a.rrid}`, "mono"),
  );
  if (hasAntibody) {
    for (const app of APPLICATIONS) {
      cellField(app, (r) =>
        applicationCell(
          r.evidence?.applications.find((use) => use.app === app),
        ),
      );
    }
  }

  field("Contact", (r) => r.type === "patient" && contactNames(r.contacts));
  field("Source", (r) => r.url && externalLink(r.url, "Open"));

  return html`<h2 id="d-title">Comparing ${pluralize(items.length, "resource")}</h2>
    <p class="cmpnote">Rows marked ● differ between the selected resources.${
      hasAntibody
        ? html` For each application: <strong>Published</strong> means a paper’s full text confirms that use; <strong>Reported</strong> means the use is attributed but not confirmed; <strong>Vendor-listed</strong> is the vendor’s claim only.`
        : ""
    }</p>
    <div class="scroll-x"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Attribute</span></th>${items.map(
      (r) => html`<th scope="col">${typeBadge(r)}<br>${displayTitle(r)}</th>`,
    )}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
