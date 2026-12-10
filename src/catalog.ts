import { eligibleUses } from "./evidence.ts";
import type {
  Area,
  CitationId,
  Content,
  CuratedArea,
  Normalized,
  Publication,
  RawResource,
  Resource,
  Use,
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
const speciesTokens = (text: string) =>
  ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;
const speciesKeys = SPECIES_ORDER.map(
  (name) => [name, speciesTokens(name)] as const,
);

const citationIds = ({ pmid, doi }: Publication | Use): CitationId[] =>
  [pmid, doi].filter((id) => id != null);

function indexPublications(papers: Publication[], stubs: Publication[]) {
  const byId = new Map<CitationId, Publication>();
  function register(ids: CitationId[], publication: Publication) {
    for (const id of ids) {
      const existing = byId.get(id);
      if (existing && existing !== publication)
        throw new Error("Conflicting publication identifier: " + id);
      byId.set(id, publication);
    }
  }
  for (const paper of papers) register(citationIds(paper), paper);
  for (const stub of stubs) {
    const ids = citationIds(stub);
    const existing = ids
      .map((id) => byId.get(id))
      .find((publication) => publication !== undefined);
    register(ids, existing ?? stub);
  }
  return byId;
}

export function createCatalog({ site, taxonomy, data }: Content) {
  function deriveSpecies(resource: RawResource): string[] {
    if (
      resource.type === "paper" &&
      taxonomy.paperGroups[resource.group].clinical
    )
      return ["Human"];
    if (resource.type === "antibody") {
      const tokens = speciesTokens(resource.react);
      return speciesKeys
        .filter(([, key]) => tokens.includes(key))
        .map(([name]) => name);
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
  const citationIndex = indexPublications(papers, data.citationStubs);
  function citation(id: CitationId) {
    const paper = citationIndex.get(id);
    if (!paper) throw new Error(`Unknown publication ${id}`);
    return paper;
  }
  const areasById = new Map<string, Content["taxonomy"]["areas"][number]>(
    taxonomy.areas.map((a) => [a.id, a]),
  );
  function area(id: string) {
    const label = areasById.get(id);
    if (!label) throw new Error("Unknown research area: " + id);
    return label;
  }
  function publicationsOf(entry: Resource): Publication[] {
    return [
      ...new Set([
        ...(entry.type === "paper" ? [entry] : []),
        ...entry.refs.map(citation),
        ...eligibleUses(entry)
          .flatMap(citationIds)
          .map((id) => citationIndex.get(id))
          .filter((pub) => pub !== undefined),
      ]),
    ];
  }
  const publicationsByEntryId = new Map(
    all.map((entry) => [entry.id, publicationsOf(entry)]),
  );
  function relatedTo(resource: Resource) {
    const cited = new Set(publicationsByEntryId.get(resource.id));
    const others = all.filter((entry) => entry.id !== resource.id);
    const linked = others.filter((entry) =>
      publicationsByEntryId.get(entry.id)?.some((pub) => cited.has(pub)),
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
