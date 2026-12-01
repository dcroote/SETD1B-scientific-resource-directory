export type CitationId = number | `10.${string}`;
export type Area =
  "clinical" | "neuro" | "devrepro" | "bloodstress" | "mechanism" | "tools";
export type CuratedArea = Area | "germline" | "embryo" | "blood" | "stress";
export type Column =
  | "reports"
  | "studies"
  | "mouse"
  | "organisms"
  | "cells"
  | "patient"
  | "reagents"
  | "data";
export type PaperGroup = "disorder" | "cohort" | "biology";
export type Access = "repository" | "vendor" | "open" | "clinician" | "authors";
export type ReagentClass =
  "rnai" | "crispr" | "expr" | "qpcr" | "insitu" | "other";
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
  setd1b?: boolean;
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
interface PaperFields extends Entry {
  type: "paper";
  title: string;
  au: string;
  authors: string[];
  year: number;
  jr: string;
  group: PaperGroup;
  url: string;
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
}
export type Paper = PaperFields &
  (
    { pmid: number; doi?: `10.${string}` } | { pmid: null; doi: `10.${string}` }
  );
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
  rclass?: ReagentClass;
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
export interface CitationStub {
  pmid: CitationId;
  au: string;
  authors: string[];
  year: number;
  jr: string;
  url: string;
  doi?: string;
}
export interface DirectoryData {
  AREAS: { id: Area; name: string; short: string }[];
  COLS: { id: Column; name: string }[];
  GROUPS: Record<PaperGroup, string>;
  papers: Paper[];
  models: Model[];
  datasets: Dataset[];
  antibodies: Antibody[];
  reagents: Reagent[];
  references: (Reference | Service | Tool)[];
  services: Service[];
  partners: Partner[];
  gaps: Gap[];
  citationStubs: CitationStub[];
  asOf: string;
  uncurated: { cancer: number; other: number; totalPubmed: number };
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
type Published = Normalized<RawResource>;
// A mixed table reads fields across kinds. An absent field is undefined and
// cannot be supplied to a record of the wrong kind.
type KeysOfUnion<T> = T extends unknown ? keyof T : never;
type TableRow<T, Keys extends PropertyKey> = T extends unknown
  ? T & Partial<Record<Exclude<Keys, keyof T>, never>>
  : never;
export type Resource = TableRow<Published, KeysOfUnion<Published>>;
