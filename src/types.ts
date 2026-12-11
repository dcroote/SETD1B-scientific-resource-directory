import type { taxonomy } from "#content/taxonomy.ts";
import type { Evidence } from "./evidence.ts";

export type Doi = `10.${string}`;

export type Rrid = `AB_${string}`;

export type CitationId = number | Doi;

/** Structural shape of a content folder's taxonomy.ts (default string ids avoid circularity). */
export interface TaxonomyShape<
  TArea extends string = string,
  TPaperGroup extends string = string,
  TReagentClass extends string = string,
> {
  readonly areas: readonly {
    readonly id: TArea;
    readonly name: string;
    readonly short: string;
  }[];
  readonly paperGroups: Readonly<
    Record<TPaperGroup, { readonly name: string; readonly clinical: boolean }>
  >;
  /** `antibody` is taken: the Reagent type filter lists antibodies under it. */
  readonly reagentClasses: Readonly<Record<TReagentClass, string>> & {
    readonly antibody?: never;
  };
}

// The literal ids in the taxonomy, so TypeScript can check the ids in each record.
type ContentTaxonomy = typeof taxonomy;

export type Area = ContentTaxonomy["areas"][number]["id"];

export type PaperGroup = keyof ContentTaxonomy["paperGroups"];

export type Access = "repository" | "vendor" | "open" | "clinician" | "authors";

export type ReagentClass = keyof ContentTaxonomy["reagentClasses"];

export type Taxonomy = TaxonomyShape<Area, PaperGroup, ReagentClass>;

export type Contact = [name: string, email: string];

export type UseStatus =
  "verified" | "listed" | "partial" | "unchecked" | "abstract" | "excluded";

export interface Use {
  status: UseStatus;
  au: string;
  year?: number;
  jr: string;
  app: string;
  src: string;
  pmid?: number;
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
  areas: Area[];
  refs?: CitationId[];
  year?: number;
}

type PublicationBase = {
  au: string;
  authors: string[];
  year: number;
  jr: string;
};

type PublicationId = { pmid: number; doi?: Doi } | { pmid?: never; doi: Doi };

export type RawPublication = PublicationBase &
  PublicationId & {
    url?: string;
  };

export type Publication = PublicationBase &
  PublicationId & {
    url: string;
  };

export type Paper = Entry &
  RawPublication & {
    type: "paper";
    title: string;
    group: PaperGroup;
    kind: string;
    species?: string[];
    contacts?: Contact[];
    inst?: string;
    nrep?: string;
    data?: string;
    notes?: string;
    fulltext?: "full" | "partial";
    variants?: string[];
    alias?: string;
    lang?: string;
    milestone?: string;
    citedBy?: string;
  };

type ListedBase = Entry & {
  name: string;
  where: string;
  note?: string;
  /** Supporting files or alternate access points for this resource. */
  links?: { label: string; url: string }[];
};

type ListedAccess =
  | { access: Exclude<Access, "authors">; url: string }
  | { access: "authors"; url?: string };

// Text fields are plain text, which the page escapes. The only HTML fields are the `name` of
// an experimental model and the site's `scopeNote`.
/** The fields cell lines and organisms share. */
type ModelFields = ListedBase &
  ListedAccess & {
    /** HTML: inline markup such as <i> for gene names and <sup> for alleles. */
    name: string;
    what: string;
    /** Additional search keywords beyond the plain-text name. */
    keywords?: string;
    /** For a cell line, the species it comes from. */
    species: string[];
    holder?: string;
    confirm?: string;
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

export type Antibody = ListedBase & {
  type: "antibody";
  access: Access;
  url: string;
  brand: string;
  host: string;
  apps: string;
  react: string;
  species?: string[];
  target?: string;
  vendorCites?: number;
  vendorVal?: string;
  usesNote?: string;
  /** Research Resource Identifier from the Antibody Registry, such as `AB_1850180`. */
  rrid?: Rrid;
  usedIn?: string;
  uses?: Use[];
};

export type Reagent = ListedBase &
  ListedAccess & {
    type: "reagent";
    what: string;
    species: string[];
    rclass: ReagentClass;
    uses?: Use[];
  };

export type Dataset = ListedBase & {
  type: "dataset";
  access: Access;
  url: string;
  what: string;
  species: string[];
};

export type PatientResource = ListedBase & {
  type: "patient";
  access: Access;
  url: string;
  what: string;
  species: string[];
  contacts?: Contact[];
};

/** Online databases and software, which RRIDs file together as tools. */
export type ToolKind = "database" | "software";

export type Tool = ListedBase & {
  type: "tool";
  access: Access;
  url: string;
  kind: ToolKind;
  what: string;
  species: string[];
};

export type Gap = Entry & {
  type: "gap";
  name: string;
  what: string;
  species: string[];
  url?: string;
  urlLabel?: string;
};

/** An institution on the map, with the records that come from it. */
export interface Place {
  id: string;
  name: string;
  /** City and country, as the map shows them. */
  city: string;
  /** Latitude and longitude in degrees. */
  at: readonly [lat: number, lon: number];
  /** Ids of the records based here: papers by where their authors work, and models,
      reagents and patient resources by who holds or runs them. */
  records: string[];
}

/** People at two mapped places who published together, with the directory's papers that show it. */
export interface Collaboration {
  between: readonly [placeId: string, placeId: string];
  /** Ids of papers in the directory with authors at both places. */
  papers: string[];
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
  citationStubs: RawPublication[];
  /** Institutions for the map. A directory without them shows no map. */
  places?: Place[];
  collaborations?: Collaboration[];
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

type BrandColor =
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

interface NormalizedFields {
  areas: Area[];
  refs: CitationId[];
  species: string[];
  evidence: Evidence | null;
}

// Antibodies also name what they detect: their `target`, or else the directory's gene.
// Papers always carry a resolved `url`, derived from PMID or DOI when omitted in raw data.
export type Resource =
  | (Paper & NormalizedFields & { url: string })
  | (CellLine & NormalizedFields)
  | (Organism & NormalizedFields)
  | (Antibody & NormalizedFields & { antigen: string })
  | (Reagent & NormalizedFields)
  | (Dataset & NormalizedFields)
  | (PatientResource & NormalizedFields)
  | (Tool & NormalizedFields)
  | (Gap & NormalizedFields);

export type ResourceOf<T extends Resource["type"]> = Extract<
  Resource,
  { type: T }
>;
