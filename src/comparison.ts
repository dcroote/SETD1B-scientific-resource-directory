import type { Catalog } from "./catalog.ts";
import { APPLICATIONS, type ApplicationEvidence } from "./evidence.ts";
import { html, joinHtml, type Html, type HtmlValue } from "./html.ts";
import {
  accessFor,
  displayTitle,
  isExperimentalModel,
  shortCitation,
  strip,
  TYPE_LABEL,
  typeLabel,
  type DirectoryRow,
} from "./presentation.ts";
import type { Antibody, Contact, Paper } from "./types.ts";

interface Cell {
  html: Html;
  cls?: string;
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
function comparisonRow(label: string, cells: Cell[]): Html {
  if (cells.every((cell) => !cell.html.markup)) return html``;
  const shown = cells.map((cell) =>
    cell.html.markup ? cell : { ...cell, html: html`—` },
  );
  const different =
    new Set(shown.map((cell) => strip(cell.html.markup))).size > 1;
  return html`<tr class="${different ? "diff" : ""}"><th scope="row">${label}</th>${shown.map(
    (cell) => html`<td class="${cell.cls ?? ""}">${cell.html}</td>`,
  )}</tr>`;
}
function authors(p: Paper) {
  if (p.authors.length <= 2) return p.authors.join(", ") || p.au;
  return `${p.authors[0] ?? p.au}, …, ${p.authors.at(-1) ?? p.au}`;
}
function contactNames(contacts?: Contact[]) {
  return contacts?.map(([name]) => name).join(", ");
}

export function comparisonHtml(items: DirectoryRow[], catalog: Catalog): Html {
  const rows: Html[] = [];
  function field(label: string, value: (r: DirectoryRow) => HtmlValue) {
    rows.push(
      comparisonRow(
        label,
        items.map((r) => ({ html: html`${value(r)}` })),
      ),
    );
  }
  field("Type", typeLabel);
  field("How to get it", (r) => accessFor(r)?.name);
  field("Research area", (r) =>
    r.areas.map((id) => catalog.area(id).short).join(", "),
  );
  field("Year", (r) => r.year);
  if (items.some((r) => r.type === "paper")) {
    const paperField = (label: string, value: (p: Paper) => HtmlValue) =>
      field(label, (r) => r.type === "paper" && value(r));
    paperField("Authors", authors);
    paperField("Journal", (p) => (p.jr ? html`<i>${p.jr}</i>` : ""));
    paperField("PMID", (p) =>
      p.pmid !== null ? html`<span class="mono">${p.pmid}</span>` : "",
    );
    paperField("Individuals reported", (p) => p.nrep);
    paperField("Institution", (p) => p.inst);
    paperField("Corresponding author", (p) => contactNames(p.contacts));
  }
  if (items.some(isExperimentalModel)) {
    field("What it is", (r) => isExperimentalModel(r) && r.what);
    field("Described in", (r) =>
      joinHtml(r.refs.map(catalog.citation).map(shortCitation), ", "),
    );
  }
  field(
    "Species",
    (r) =>
      r.species.length > 0 &&
      r.species.join(", ") + (r.type === "antibody" ? " (reactivity)" : ""),
  );
  field("Evidence of use", (r) => r.evidence?.label);
  field(
    "Verified in full text",
    ({ evidence }) =>
      evidence &&
      `${evidence.verifiedCount} of ${evidence.eligibleCount} eligible ${evidence.eligibleCount === 1 ? "use" : "uses"}`,
  );
  field("Labs using it", (r) => r.evidence?.labs.join("; "));
  if (items.some((r) => r.type === "antibody")) {
    const antibodyField = (label: string, value: (a: Antibody) => HtmlValue) =>
      field(label, (r) => r.type === "antibody" && value(r));
    antibodyField("Brand", (a) => a.brand);
    antibodyField("Host", (a) => a.host);
    antibodyField("Reacts with", (a) => a.react);
    antibodyField("RRID", (a) =>
      a.rrid ? html`<span class="mono">RRID:${a.rrid}</span>` : "",
    );
    for (const app of APPLICATIONS) {
      rows.push(
        comparisonRow(
          app,
          items.map((r) =>
            applicationCell(
              r.evidence?.applications.find((use) => use.app === app),
            ),
          ),
        ),
      );
    }
  }
  field(
    "Details",
    (r) =>
      r.type !== "paper" &&
      r.type !== "antibody" &&
      !isExperimentalModel(r) &&
      r.what,
  );
  field("Contact", (r) => r.type === "patient" && contactNames(r.contacts));
  field("Source", (r) =>
    r.url
      ? html`<a href="${r.url}" target="_blank" rel="noopener">Open</a>`
      : "",
  );
  return html`<h2 id="d-title">Comparing ${items.length} resources</h2>
    <p class="cmpnote">Rows marked ● differ between the selected resources. For each application: <strong>Published</strong> means a paper’s full text confirms that use; <strong>Reported</strong> means the use is attributed but not confirmed; <strong>Vendor-listed</strong> is the vendor’s claim only.</p>
    <div class="cmpwrap"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Attribute</span></th>${items.map(
      (r) =>
        html`<th scope="col"><span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span><br>${displayTitle(r)}</th>`,
    )}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
