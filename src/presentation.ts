import type {
  Access,
  Doi,
  Paper,
  Publication,
  Resource,
  ResourceOf,
  Rrid,
  Taxonomy,
  ToolKind,
} from "./types.ts";

export const HTML_TAG_RE = /<\/?[a-z][^<>]*>/i;

// Markup to plain text. Like HTML, only a "<" followed by a letter opens a tag, so text such
// as "ages < 5 or > 10" is kept. A superscript stays apart from the text before it, so an
// allele written Gene<sup>tm1</sup> reads "Gene tm1".
export const strip = (s: string) =>
  s.replace(/<sup\b[^<>]*>/gi, " ").replace(/<\/?[a-z][^<>]*>/gi, "");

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
} satisfies Record<Resource["type"], string>;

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
} satisfies Record<Resource["type"], string>;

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
export function typeLabel(r: Resource): string {
  const kind = kindLabel(r);
  return kind ? `${TYPE_LABEL[r.type]} · ${kind}` : TYPE_LABEL[r.type];
}

interface AccessOption {
  readonly id: Access;
  readonly name: string;
  readonly short: string;
  readonly rank: number;
}

const ACCESS_BY_ID = {
  repository: {
    id: "repository",
    name: "Order from a repository",
    short: "Repository",
    rank: 0,
  },
  vendor: {
    id: "vendor",
    name: "Buy from a vendor",
    short: "Vendor",
    rank: 1,
  },
  open: {
    id: "open",
    name: "Open online",
    short: "Open",
    rank: 2,
  },
  clinician: {
    id: "clinician",
    name: "Ordered by a clinician",
    short: "Via clinician",
    rank: 3,
  },
  authors: {
    id: "authors",
    name: "Ask the authors",
    short: "Ask authors",
    rank: 4,
  },
} as const satisfies Record<Access, AccessOption>;

export const ACCESS: readonly AccessOption[] = Object.values(ACCESS_BY_ID);

export function accessFor(
  resource: Exclude<Resource, { type: "gap" }>,
): AccessOption;
export function accessFor(resource: Resource): AccessOption | undefined;
export function accessFor(resource: Resource): AccessOption | undefined {
  if (resource.type === "gap") return undefined;
  return ACCESS_BY_ID[resource.type === "paper" ? "open" : resource.access];
}

type ListedAccessInput = {
  type: Exclude<Resource["type"], "paper" | "gap">;
  access: Access;
  where: string;
};

export function accessDescription(
  r: ListedAccessInput,
  format?: "colon" | "parens",
): string;
export function accessDescription(
  r: { type: "paper" } | { type: "gap" } | ListedAccessInput,
  format?: "colon" | "parens",
): string | undefined;
export function accessDescription(
  r: { type: "paper" } | { type: "gap" } | ListedAccessInput,
  format: "colon" | "parens" = "colon",
): string | undefined {
  if (r.type === "paper" || r.type === "gap") return undefined;
  const access = ACCESS_BY_ID[r.access].name;
  const where = r.where.trim();
  if (!where || where.toLowerCase() === access.toLowerCase()) return access;
  return format === "parens" ? `${access} (${where})` : `${access}: ${where}`;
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
): r is ResourceOf<"cell-line" | "organism"> =>
  r.type === "cell-line" || r.type === "organism";

export const isReagent = (r: Resource) =>
  r.type === "antibody" || r.type === "reagent";

export const isReview = (r: Resource) =>
  r.type === "paper" && r.kind === "Review";

export function speciesNote(r: Resource): string {
  return r.type === "antibody" ? "reactivity" : isReview(r) ? "covered" : "";
}

export function shortCitation({
  au,
  year,
}: Pick<Publication, "au" | "year">): string {
  return `${au.trim().replace(/\s+\S+$/, "")} ${year}`;
}

export function formatFullCitation({
  au,
  year,
  jr,
}: Pick<Publication, "au" | "year" | "jr">): string {
  return `${au} ${year}, ${jr}`;
}

export function publicationAuthors({ au, authors }: Publication): string[] {
  return authors.includes(au) ? authors : [au, ...authors];
}

export function publicationUrl(
  pub:
    | { pmid: number; doi?: Doi; url?: string }
    | { pmid?: number; doi: Doi; url?: string },
): string;
export function publicationUrl(pub: {
  pmid?: number;
  doi?: Doi;
  url?: string;
}): string | undefined;
export function publicationUrl({
  pmid,
  doi,
  url,
}: {
  pmid?: number;
  doi?: Doi;
  url?: string;
}): string | undefined {
  if (pmid !== undefined) return `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
  if (url) return url;
  if (doi) return `https://doi.org/${doi}`;
  return undefined;
}

export function rridUrl(rrid: Rrid): string {
  return `https://www.antibodyregistry.org/${encodeURIComponent(rrid)}`;
}

export function studyType(
  paper: Pick<Paper, "kind" | "group">,
  taxonomy: Taxonomy,
): string {
  return paper.kind || taxonomy.paperGroups[paper.group].name;
}

export function pluralize(
  n: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
