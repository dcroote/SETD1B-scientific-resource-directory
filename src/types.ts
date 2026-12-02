import type {
  AREAS,
  PAPER_GROUPS,
  REAGENT_CLASSES,
} from "#content/taxonomy.ts";

type Doi = `10.${string}`;
export type CitationId = number | Doi;
/** A research area as content/taxonomy.ts lists it. */
export interface AreaDefinition<
  Id extends string = string,
  Included extends string = string,
> {
  readonly id: Id;
  readonly name: string;
  readonly short: string;
  /** Finer-grained ids curators may use in `areas`, filed under this area. */
  readonly includes?: readonly Included[];
}
// The literal ids in the taxonomy, so TypeScript can check the ids in each record.
type ListedArea = (typeof AREAS)[number];
export type Area = ListedArea["id"];
type IncludedIds<A> = A extends { readonly includes: readonly (infer Id)[] }
  ? Id
  : never;
export type CuratedArea = Area | IncludedIds<ListedArea>;
export type Column =
  | "reports"
  | "studies"
  | "mouse"
  | "organisms"
  | "cells"
  | "patient"
  | "reagents"
  | "data";
export type PaperGroup = keyof typeof PAPER_GROUPS;
export type Access = "repository" | "vendor" | "open" | "clinician" | "authors";
export type ReagentClass = keyof typeof REAGENT_CLASSES;
export type Contact = [name: string, email: string];
export type UseStatus =
  "verified" | "listed" | "partial" | "unchecked" | "abstract";

export interface Use {
  status: UseStatus;
  au: string;
  year: number | null;
  jr: string;
  app: string;
  src: string;
  pmid?: number | null;
  doi?: string;
  url?: string;
  sample?: string;
  lab?: string;
  note?: string;
  ko?: boolean;
  /** The paper studies the directory's gene itself, not only uses the item. */
  aboutGene?: boolean;
  flag?: string;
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
interface Listed extends Entry {
  name: string;
  col: Column;
  access: Access;
  where: string;
  note?: string;
}
export interface Model extends Listed {
  type: "model";
  what: string;
  plain: string;
  organism: string;
  holder?: string;
  confirm?: true | string;
  caveat?: string;
  uses?: Use[];
}
export interface Antibody extends Listed {
  type: "antibody";
  brand: string;
  host: string;
  apps: string;
  react: string;
  url: string;
  target?: string;
  citeab?: number;
  citedApps?: string;
  vendorCites?: number;
  vendorVal?: string;
  usesNote?: string;
  rrid?: string;
  usedIn?: string;
  uses?: Use[];
}
export interface Reagent extends Listed {
  type: "reagent";
  what: string;
  rclass: ReagentClass;
  uses?: Use[];
}
export interface Dataset extends Listed {
  type: "dataset";
  what: string;
  url: string;
}
export interface Reference extends Listed {
  type: "reference";
  what: string;
  url: string;
  rclass?: "tool";
}
export interface Service extends Listed {
  type: "service";
  what: string;
  url: string;
  contacts?: Contact[];
}
export interface Tool extends Listed {
  type: "tool";
  what: string;
  url: string;
  rclass?: "tool";
}
export interface Gap extends Entry {
  type: "gap";
  name: string;
  what: string;
  col: Column;
  urlLabel?: string;
}
export interface Partner extends Entry {
  type: "org";
  name: string;
  what: string;
  url: string;
}
export interface DirectoryData {
  papers: Paper[];
  models: Model[];
  datasets: Dataset[];
  antibodies: Antibody[];
  reagents: Reagent[];
  references: (Reference | Service | Tool)[];
  services: Service[];
  partners: Partner[];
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
}
export type RawResource =
  | Paper
  | Model
  | Antibody
  | Reagent
  | Dataset
  | Reference
  | Service
  | Tool
  | Gap;
interface CatalogFields {
  areas: Area[];
  col: Column;
  refs: CitationId[];
  species: string[];
}
export type Normalized<T extends RawResource> = T extends RawResource
  ? Omit<T, keyof CatalogFields> & CatalogFields
  : never;
export type Resource = Normalized<RawResource>;
