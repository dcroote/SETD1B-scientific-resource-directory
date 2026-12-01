import type {
  Area,
  CitationId,
  CitationStub,
  CuratedArea,
  DirectoryData,
  Normalized,
  Paper,
  RawResource,
  Resource,
} from "./types.ts";

export const SPECIES_ORDER = [
  "Human",
  "Mouse",
  "Rat",
  "Monkey",
  "Zebrafish",
  "Xenopus",
  "Drosophila",
  "C. elegans",
  "Yeast",
];
const speciesByName = new Map(
  SPECIES_ORDER.map((name) => [name.toLowerCase(), name]),
);

function deriveSpecies(resource: RawResource): string[] {
  if (resource.type === "paper" && resource.group !== "biology")
    return ["Human"];
  if (resource.type === "model") {
    const firstWord = resource.organism.split(" ", 1)[0]?.toLowerCase() ?? "";
    return [speciesByName.get(firstWord) ?? resource.organism];
  }
  if (resource.type === "antibody") {
    const names = resource.react
      .toLowerCase()
      .split(/[^a-z]+/)
      .map((word) => speciesByName.get(word));
    return [...new Set(names.filter((name) => name !== undefined))];
  }
  return [];
}

function areaOf(id: CuratedArea): Area {
  switch (id) {
    case "germline":
    case "embryo":
      return "devrepro";
    case "blood":
    case "stress":
      return "bloodstress";
    default:
      return id;
  }
}
const areasOf = (areas: CuratedArea[]) => [...new Set(areas.map(areaOf))];

function normalize<T extends RawResource>(entry: T): Normalized<T>;
function normalize(entry: RawResource): Normalized<RawResource> {
  const col =
    entry.type === "paper"
      ? entry.group === "biology"
        ? "studies"
        : "reports"
      : entry.col;
  return {
    ...entry,
    col,
    areas: areasOf(entry.areas),
    refs: entry.refs ?? [],
    species: entry.species ?? deriveSpecies(entry),
  };
}

export function createCatalog(data: DirectoryData) {
  const papers = data.papers.map(normalize);
  const models = data.models.map(normalize);
  const datasets = data.datasets.map(normalize);
  const antibodies = data.antibodies.map(normalize);
  const reagents = data.reagents.map(normalize);
  const references = data.references.map(normalize);
  const services = data.services.map(normalize);
  const gaps = data.gaps.map(normalize);
  const partners = data.partners.map((entry) => ({
    ...entry,
    areas: areasOf(entry.areas),
  }));
  const all: Resource[] = [
    ...papers,
    ...models,
    ...datasets,
    ...antibodies,
    ...reagents,
    ...references,
    ...services,
    ...gaps,
  ];
  const publications = new Map<CitationId, Paper | CitationStub>();
  for (const stub of data.citationStubs) publications.set(stub.pmid, stub);
  for (const paper of papers) {
    if (paper.pmid !== null) publications.set(paper.pmid, paper);
    if (paper.doi) publications.set(paper.doi, paper);
  }
  function citation(id: CitationId) {
    const paper = publications.get(id);
    if (!paper) throw new Error(`Unknown publication ${id}`);
    return paper;
  }
  return {
    AREAS: data.AREAS,
    COLS: data.COLS,
    GROUPS: data.GROUPS,
    asOf: data.asOf,
    uncurated: data.uncurated,
    all,
    papers,
    models,
    datasets,
    antibodies,
    reagents,
    references,
    services,
    partners,
    gaps,
    citation,
  };
}
export type Catalog = ReturnType<typeof createCatalog>;
