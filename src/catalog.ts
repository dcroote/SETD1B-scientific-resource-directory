import type {
  Area,
  CitationId,
  Content,
  CuratedArea,
  Normalized,
  Publication,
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

function indexPublications(papers: Publication[], stubs: Publication[]) {
  const byId = new Map<CitationId, Publication>();
  const identifiers = (p: Publication) =>
    [p.pmid, p.doi].filter((id) => id != null);
  function register(ids: CitationId[], publication: Publication) {
    for (const id of ids) {
      const existing = byId.get(id);
      if (existing && existing !== publication)
        throw new Error("Conflicting publication identifier: " + id);
      byId.set(id, publication);
    }
  }
  for (const paper of papers) register(identifiers(paper), paper);
  for (const stub of stubs) {
    const ids = identifiers(stub);
    const existing = ids
      .map((id) => byId.get(id))
      .find((publication) => publication !== undefined);
    register(ids, existing ?? stub);
  }
  return (id: CitationId) => {
    const paper = byId.get(id);
    if (!paper) throw new Error(`Unknown publication ${id}`);
    return paper;
  };
}

export function createCatalog({ site, taxonomy, data }: Content) {
  function deriveSpecies(resource: RawResource): string[] {
    if (
      resource.type === "paper" &&
      taxonomy.paperGroups[resource.group].clinical
    )
      return ["Human"];
    if (resource.type === "antibody") {
      const names = resource.react
        .toLowerCase()
        .split(/[^a-z]+/)
        .map((word) => speciesByName.get(word));
      return [...new Set(names.filter((name) => name !== undefined))];
    }
    return [];
  }

  // Each area files its own id, and each alias the id of the area it belongs to.
  const areaByCuratedId = new Map<string, Area>([
    ...taxonomy.areas.map((a) => [a.id, a.id] as const),
    ...Object.entries(taxonomy.areaAliases),
  ]);
  function areaOf(id: CuratedArea): Area {
    const area = areaByCuratedId.get(id);
    if (!area) throw new Error("Unknown research area: " + id);
    return area;
  }

  function normalize<T extends RawResource>(entry: T): Normalized<T>;
  function normalize(entry: RawResource): Normalized<RawResource> {
    const fields = {
      areas: [...new Set(entry.areas.map(areaOf))],
      refs: entry.refs ?? [],
      species: entry.species ?? deriveSpecies(entry),
    };
    return entry.type === "antibody"
      ? { ...entry, ...fields, antigen: entry.target || site.gene }
      : { ...entry, ...fields };
  }

  const papers = data.papers.map(normalize);
  const cellLines = data.cellLines.map(normalize);
  const organisms = data.organisms.map(normalize);
  const datasets = data.datasets.map(normalize);
  const antibodies = data.antibodies.map(normalize);
  const reagents = data.reagents.map(normalize);
  const tools = data.tools.map(normalize);
  const patients = data.patients.map(normalize);
  const gaps = data.gaps.map(normalize);
  const all: Resource[] = [
    ...papers,
    ...cellLines,
    ...organisms,
    ...datasets,
    ...antibodies,
    ...reagents,
    ...tools,
    ...patients,
    ...gaps,
  ];
  const citation = indexPublications(papers, data.citationStubs);
  const areasById = new Map<string, Content["taxonomy"]["areas"][number]>(
    taxonomy.areas.map((a) => [a.id, a]),
  );
  function area(id: string) {
    const label = areasById.get(id);
    if (!label) throw new Error("Unknown research area: " + id);
    return label;
  }
  function relatedTo(resource: Resource) {
    const cited = new Set(
      resource.type === "paper"
        ? [citation(resource.pmid ?? resource.doi)]
        : resource.refs.map(citation),
    );
    const others = all.filter((entry) => entry.id !== resource.id);
    const linked = others.filter(
      (entry) =>
        (entry.type === "paper" && cited.has(entry)) ||
        entry.refs.some((id) => cited.has(citation(id))),
    );
    const same = others
      .filter(
        (entry) =>
          entry.type !== "paper" &&
          !linked.includes(entry) &&
          entry.areas.some((area) => resource.areas.includes(area)),
      )
      .slice(0, 6);
    return { linked, same };
  }
  return {
    site,
    taxonomy,
    asOf: data.asOf,
    fullTextPapers: papers.filter((paper) => paper.fulltext === true).length,
    all,
    papers,
    cellLines,
    organisms,
    datasets,
    antibodies,
    reagents,
    tools,
    patients,
    gaps,
    citation,
    relatedTo,
    area,
  };
}
export type Catalog = ReturnType<typeof createCatalog>;

const speciesRank = new Map(SPECIES_ORDER.map((name, i) => [name, i]));
export function compareSpecies(a: string, b: string): number {
  const ai = speciesRank.get(a) ?? SPECIES_ORDER.length;
  const bi = speciesRank.get(b) ?? SPECIES_ORDER.length;
  return (
    ai - bi ||
    a.toLowerCase().localeCompare(b.toLowerCase()) ||
    a.localeCompare(b)
  );
}
export function sortSpecies(species: readonly string[]): string[] {
  return [...species].sort(compareSpecies);
}
