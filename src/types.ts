import type { taxonomy } from "#content/taxonomy.ts";

type Doi = `10.${string}`;
export type CitationId = number | Doi;
// The literal ids in the taxonomy, so TypeScript can check the ids in each record.
type ContentTaxonomy = typeof taxonomy;
export type Area = ContentTaxonomy["areas"][number]["id"];
export type CuratedArea = Area | keyof ContentTaxonomy["areaAliases"];
export type PaperGroup = keyof ContentTaxonomy["paperGroups"];
export type Access = "repository" | "vendor" | "open" | "clinician" | "authors";
export type ReagentClass = keyof ContentTaxonomy["reagentClasses"];
export type Contact = [name: string, email: string];
export type UseStatus =
  "verified" | "listed" | "partial" | "unchecked" | "abstract" | "excluded";

export interface Use {
  status: UseStatus;
  au: string;
  year: number | null;
  jr: string;
  app: string;
  src: string;
  pmid?: number | null;
  doi?: Doi;
  url?: string;
  sample?: string;
  lab?: string;
  note?: string;
  /** Demonstrated loss of the target in knockdown or knockout material. */
  ko?: boolean;
  /** The paper studies the directory's gene itself, not only uses the item. */
  aboutGene?: boolean;
}
interface Entry {
  id: string;
  areas: CuratedArea[];
  species?: string[];
  refs?: CitationId[];
  year?: number | null;
  url?: string;
}
export type Publication = {
  au: string;
  authors: string[];
  year: number;
  jr: string;
  url: string;
} & ({ pmid: number; doi?: Doi } | { pmid: null; doi: Doi });
export type Paper = Entry &
  Publication & {
    type: "paper";
    title: string;
    group: PaperGroup;
    kind: string;
    contacts?: Contact[];
    inst?: string;
    nrep?: string;
    data?: string;
    notes?: string;
    fulltext?: true | "partial";
    variants?: string[];
    alias?: string;
    lang?: string;
    milestone?: string;
    citedBy?: string;
  };
type ListedAccess =
  | { access: Exclude<Access, "authors">; url: string }
  | { access: "authors"; url?: string };
type Listed = Entry &
  ListedAccess & {
    name: string;
    where: string;
    note?: string;
    /** Supporting files or alternate access points for this resource. */
    links?: { label: string; url: string }[];
  };
// Text fields are plain text, which the page escapes. The only HTML fields are the `name` of
// an experimental model and the site's `scopeNote`.
/** The fields cell lines and organisms share. */
type ModelFields = Listed & {
  /** HTML: inline markup such as <i> for gene names and <sup> for alleles. */
  name: string;
  what: string;
  plain: string;
  /** For a cell line, the species it comes from. */
  species: string[];
  holder?: string;
  confirm?: true | string;
  caveat?: string;
  uses?: Use[];
};
/** Cells and the cultures grown from them, such as differentiated neurons and organoids. */
export type CellLine = ModelFields & {
  type: "cell-line";
};
/** Animal strains and lines. */
export type Organism = ModelFields & {
  type: "organism";
};
/** Journals' key resources tables list both as "Experimental models". */
export type ExperimentalModel = CellLine | Organism;
export type Antibody = Listed & {
  type: "antibody";
  brand: string;
  host: string;
  apps: string;
  react: string;
  /** Required even when `access` is "authors". */
  url: string;
  target?: string;
  vendorCites?: number;
  vendorVal?: string;
  usesNote?: string;
  /** Research Resource Identifier from the Antibody Registry, such as `AB_1850180`. */
  rrid?: string;
  usedIn?: string;
  uses?: Use[];
};
export type Reagent = Listed & {
  type: "reagent";
  what: string;
  rclass: ReagentClass;
  uses?: Use[];
};
export type Dataset = Listed & {
  type: "dataset";
  what: string;
  /** Required even when `access` is "authors". */
  url: string;
};
export type PatientResource = Listed & {
  type: "patient";
  what: string;
  /** Required even when `access` is "authors". */
  url: string;
  contacts?: Contact[];
};
/** Online databases and software, which RRIDs file together as tools. */
export type ToolKind = "database" | "software";
export type Tool = Listed & {
  type: "tool";
  kind: ToolKind;
  what: string;
  /** Required even when `access` is "authors". */
  url: string;
};
export interface Gap extends Entry {
  type: "gap";
  name: string;
  what: string;
  urlLabel?: string;
}
export interface DirectoryData {
  papers: Paper[];
  cellLines: CellLine[];
  organisms: Organism[];
  datasets: Dataset[];
  antibodies: Antibody[];
  reagents: Reagent[];
  tools: Tool[];
  patients: PatientResource[];
  gaps: Gap[];
  citationStubs: Publication[];
  /** UTC time of the last change to entry data. */
  asOf: string;
}
export interface SiteConfig {
  /** Official symbol of the human gene, as the directory writes it. */
  gene: string;
  title: string;
  description: string;
  organization: { name: string; url: string };
  /** The condition the directory is about, for the page's structured data. */
  condition?: { name: string; alternateName?: string; omim?: string };
  pubmedUrl: string;
  /** HTML shown below the table about what the directory leaves out. */
  scopeNote: string;
  targetAntibodyLabel: string;
  /** Brand colors as [light theme, dark theme]. The page's theme-color is `bg`. */
  palette: Record<BrandColor, readonly [light: string, dark: string]>;
}
export type BrandColor =
  | "bg"
  | "bg-top"
  | "bg-bottom"
  | "surface"
  | "sunk"
  | "line"
  | "ink"
  | "heading"
  | "muted"
  | "accent"
  | "accent-ink"
  | "accent-soft"
  | "mark";
/** The shape of content/taxonomy.ts. */
export interface Taxonomy {
  readonly areas: readonly {
    readonly id: Area;
    readonly name: string;
    readonly short: string;
  }[];
  readonly areaAliases: Readonly<Record<string, Area>>;
  readonly paperGroups: Readonly<
    Record<PaperGroup, { readonly name: string; readonly clinical: boolean }>
  >;
  /** `antibody` is taken: the Reagent type filter lists antibodies under it. */
  readonly reagentClasses: Readonly<Record<ReagentClass, string>> & {
    readonly antibody?: never;
  };
}
/** What a content folder's index.ts exports as `content`. */
export interface Content {
  site: SiteConfig;
  taxonomy: Taxonomy;
  data: DirectoryData;
}
export type RawResource =
  | Paper
  | CellLine
  | Organism
  | Antibody
  | Reagent
  | Dataset
  | PatientResource
  | Tool
  | Gap;
interface CatalogFields {
  areas: Area[];
  refs: CitationId[];
  species: string[];
}
// Antibodies also name what they detect: their `target`, or else the directory's gene.
export type Normalized<T extends RawResource> = T extends RawResource
  ? Omit<T, keyof CatalogFields> &
      CatalogFields &
      (T extends Antibody ? { antigen: string } : unknown)
  : never;
export type Resource = Normalized<RawResource>;
