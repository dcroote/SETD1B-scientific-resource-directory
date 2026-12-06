import type { Catalog } from "./catalog.ts";
import { APPLICATIONS, type ApplicationEvidence } from "./evidence.ts";
import {
  accessFor,
  displayTitle,
  esc,
  shortCitation,
  strip,
  TYPE_LABEL,
  type DirectoryRow,
} from "./presentation.ts";
import type { Antibody, Paper } from "./types.ts";

interface Cell {
  html: string;
  cls?: string;
}
function applicationCell(use?: ApplicationEvidence): Cell {
  if (!use) return { html: "—" };
  switch (use.level) {
    case "published":
      return { html: `✓ Published (${use.count})`, cls: "yes" };
    case "reported":
      return { html: "Reported", cls: "mid" };
    case "cited":
      return { html: "Cited", cls: "mid" };
    case "vendor":
      return { html: "Vendor-listed", cls: "no" };
    case "none":
      return { html: "No", cls: "no" };
  }
}
function comparisonRow(label: string, cells: Cell[]) {
  if (cells.every((cell) => cell.html === "—")) return "";
  const different = new Set(cells.map((cell) => strip(cell.html))).size > 1;
  return `<tr class="${different ? "diff" : ""}"><th scope="row">${label}</th>${cells.map((cell) => `<td class="${cell.cls ?? ""}">${cell.html}</td>`).join("")}</tr>`;
}
function authors(p: Paper) {
  if (p.authors.length <= 2) return esc(p.authors.join(", ") || p.au);
  return esc(p.authors[0] ?? p.au) + ", …, " + esc(p.authors.at(-1) ?? p.au);
}

export function comparisonHtml(items: DirectoryRow[], catalog: Catalog) {
  const rows: string[] = [];
  function field(
    label: string,
    value: (r: DirectoryRow) => string | undefined,
  ) {
    rows.push(
      comparisonRow(
        label,
        items.map((r) => ({ html: value(r) ?? "—" })),
      ),
    );
  }
  field(
    "Type",
    (r) =>
      TYPE_LABEL[r.type] +
      (r.type === "paper" && r.kind ? " · " + esc(r.kind) : ""),
  );
  field("How to get it", (r) => accessFor(r)?.name);
  field(
    "Research area",
    (r) => r.areas.map((id) => catalog.area(id).short).join(", ") || undefined,
  );
  field("Year", (r) => (r.year ? String(r.year) : undefined));
  if (items.some((r) => r.type === "paper")) {
    const paperField = (
      label: string,
      value: (p: Paper) => string | undefined,
    ) => field(label, (r) => (r.type === "paper" ? value(r) : undefined));
    paperField("Authors", authors);
    paperField("Journal", (p) => (p.jr ? `<i>${esc(p.jr)}</i>` : undefined));
    paperField("PMID", (p) =>
      p.pmid ? `<span class="mono">${p.pmid}</span>` : undefined,
    );
    paperField("Individuals reported", (p) => p.nrep && esc(p.nrep));
    paperField("Institution", (p) => p.inst && esc(p.inst));
    field("Corresponding author", (r) =>
      "contacts" in r
        ? r.contacts.map(([name]) => esc(name)).join(", ")
        : undefined,
    );
  }
  if (items.some((r) => r.type === "model")) {
    field("Organism", (r) => (r.type === "model" ? r.organism : undefined));
    field("What it is", (r) => (r.type === "model" ? esc(r.what) : undefined));
    field(
      "Described in",
      (r) =>
        r.refs.map(catalog.citation).map(shortCitation).join(", ") || undefined,
    );
  }
  field("Species", (r) =>
    r.species.length
      ? r.species.map(esc).join(", ") +
        (r.type === "antibody" ? " (reactivity)" : "")
      : undefined,
  );
  field("Evidence of use", (r) => r.evidence?.label);
  field("Verified in full text", (r) =>
    r.evidence
      ? `${r.evidence.verifiedCount} of ${r.evidence.uses.length} listed`
      : undefined,
  );
  field(
    "Labs using it",
    (r) => r.evidence?.labs.map(esc).join("; ") || undefined,
  );
  if (items.some((r) => r.type === "antibody")) {
    const antibodyField = (
      label: string,
      value: (a: Antibody) => string | undefined,
    ) => field(label, (r) => (r.type === "antibody" ? value(r) : undefined));
    antibodyField("CiteAb citations", (a) => a.citeab?.toString());
    antibodyField("Brand", (a) => (a.brand ? esc(a.brand) : undefined));
    antibodyField("Host", (a) => a.host || undefined);
    antibodyField("Reacts with", (a) => (a.react ? esc(a.react) : undefined));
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
  field("Details", (r) =>
    r.type !== "paper" && r.type !== "model" && r.type !== "antibody"
      ? esc(r.what)
      : undefined,
  );
  field("Source", (r) =>
    r.url
      ? `<a href="${r.url}" target="_blank" rel="noopener">Open</a>`
      : undefined,
  );
  return `<h2 id="d-title">Comparing ${items.length} resources</h2>
    <p class="cmpnote">Rows marked ● differ between the selected resources. For each application: <strong>Published</strong> means a paper’s full text confirms that use; <strong>Reported</strong> means the use is attributed but not confirmed; <strong>Cited</strong> means CiteAb attributes that application and the tag has not been ruled out by source checking; <strong>Vendor-listed</strong> is the vendor’s claim only.</p>
    <div class="cmpwrap"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Attribute</span></th>${items.map((r) => `<th scope="col"><span class="typelabel t-${r.type}">${TYPE_LABEL[r.type]}</span><br>${displayTitle(r)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}
