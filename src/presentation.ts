import type {
  Access,
  ExperimentalModel,
  Publication,
  Resource,
  ToolKind,
} from "./types.ts";
import type { Evidence } from "./evidence.ts";
import { html, raw, type Html } from "./html.ts";

export type DirectoryRow = Resource & {
  evidence: Evidence | null;
  searchText: string;
};

// Markup to plain text. Like HTML, only a "<" followed by a letter opens a tag, so text such
// as "ages < 5 or > 10" is kept. A superscript stays apart from the text before it, so an
// allele written Gene<sup>tm1</sup> reads "Gene tm1".
export const strip = (s: string | number) =>
  String(s)
    .replace(/<sup\b[^<>]*>/gi, " ")
    .replace(/<\/?[a-z][^<>]*>/gi, "");
export const TYPE_LABEL = {
  paper: "Paper",
  "cell-line": "Cell line",
  organism: "Organism",
  dataset: "Dataset",
  antibody: "Antibody",
  reagent: "Reagent",
  tool: "Tool",
  patient: "Patient resource",
  gap: "Open need",
};
export const TYPE_PLURAL = {
  paper: "Papers",
  "cell-line": "Cell lines",
  organism: "Organisms",
  dataset: "Datasets",
  antibody: "Antibodies",
  reagent: "Reagents",
  tool: "Tools",
  patient: "Patients",
  gap: "Open needs",
} satisfies Record<keyof typeof TYPE_LABEL, string>;
export const TOOL_KIND: Record<ToolKind, string> = {
  database: "Database",
  software: "Software",
};
// A paper's `kind` is free text; a tool's is one of TOOL_KIND.
export const kindLabel = (r: Resource) =>
  r.type === "paper"
    ? r.kind
    : r.type === "tool"
      ? TOOL_KIND[r.kind]
      : undefined;
// The type as the page labels it, followed by the record's kind.
export function typeLabel(r: Resource): Html {
  const kind = kindLabel(r);
  return html`${TYPE_LABEL[r.type]}${kind ? ` · ${kind}` : ""}`;
}
export const ACCESS = [
  {
    id: "repository",
    name: "Order from a repository",
    pill: "repo",
    short: "Repository",
    rank: 0,
  },
  {
    id: "vendor",
    name: "Buy from a vendor",
    pill: "vendor",
    short: "Vendor",
    rank: 1,
  },
  { id: "open", name: "Open online", pill: "open", short: "Open", rank: 2 },
  {
    id: "clinician",
    name: "Ordered by a clinician",
    pill: "vendor",
    short: "Via clinician",
    rank: 3,
  },
  {
    id: "authors",
    name: "Ask the authors",
    pill: "authors",
    short: "Ask authors",
    rank: 4,
  },
];
export function accessFor(resource: Resource) {
  const id: Access | undefined =
    resource.type === "paper"
      ? "open"
      : resource.type === "gap"
        ? undefined
        : resource.access;
  return ACCESS.find((option) => option.id === id);
}
export const titleOf = (r: Resource) =>
  r.type === "paper"
    ? r.title
    : r.type === "antibody"
      ? `${r.brand} anti-${r.antigen} ${r.name}`
      : strip(r.name);
// Cell lines and organisms share their fields, including a `name` written in HTML.
export const isExperimentalModel = (
  r: Resource,
): r is Extract<Resource, { type: ExperimentalModel["type"] }> =>
  r.type === "cell-line" || r.type === "organism";
export const displayTitle = (r: Resource): Html =>
  isExperimentalModel(r) ? raw(r.name) : html`${titleOf(r)}`;
export const isReagent = (r: Resource) =>
  r.type === "antibody" || r.type === "reagent";
export const isReview = (r: Resource) =>
  r.type === "paper" && r.kind === "Review";
export function shortCitation({ au, year }: Publication): Html {
  return html`${au.trim().replace(/\s+\S+$/, "")} ${year}`;
}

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
