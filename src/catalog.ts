import { eligibleUses, evaluateEvidence } from "./evidence.ts";
import { publicationUrl } from "./presentation.ts";
import type {
  Antibody,
  Area,
  CitationId,
  Content,
  Paper,
  Publication,
  RawPublication,
  RawResource,
  Resource,
  ResourceOf,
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
] as const;

const speciesRank = new Map<string, number>(
  SPECIES_ORDER.map((name, i) => [name, i]),
);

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

const speciesTokens = (text: string) =>
  ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;

const speciesKeys = SPECIES_ORDER.map(
  (name) => [name, speciesTokens(name)] as const,
);

const citationIds = ({ pmid, doi }: RawPublication | Use): CitationId[] => [
  ...(pmid !== undefined ? [pmid] : []),
  ...(doi !== undefined ? [doi] : []),
];

function materializeUrl<T extends RawPublication>(pub: T): T & { url: string } {
  return { ...pub, url: pub.url || publicationUrl(pub) };
}

function indexPublications(
  papers: readonly Publication[],
  stubs: readonly Publication[],
) {
  const byId = new Map<CitationId, Publication>();
  const paperSet = new Set<Publication>(papers);

  function register(ids: CitationId[], publication: Publication) {
    for (const id of ids) {
      const existing = byId.get(id);
      if (existing && existing !== publication)
        throw new Error(`Conflicting publication identifier: ${id}`);
      byId.set(id, publication);
    }
  }

  for (const paper of papers) register(citationIds(paper), paper);
  for (const stub of stubs) {
    const ids = citationIds(stub);
    const matchedPaper = ids
      .map((id) => byId.get(id))
      .find(
        (publication): publication is Publication =>
          publication !== undefined && paperSet.has(publication),
      );
    register(ids, matchedPaper ?? stub);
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

  const fullTextPapers = data.papers.filter(
    (paper) => paper.fulltext === "full",
  ).length;

  function commonFields(entry: RawResource) {
    return {
      areas: [...new Set(entry.areas)],
      refs: entry.refs ?? [],
      species: sortSpecies([...new Set(entry.species ?? deriveSpecies(entry))]),
      evidence: evaluateEvidence(entry, site.gene, fullTextPapers),
    };
  }

  const normalizePaper = (paper: Paper): ResourceOf<"paper"> => ({
    ...materializeUrl(paper),
    ...commonFields(paper),
  });

  const normalizeAntibody = (antibody: Antibody): ResourceOf<"antibody"> => ({
    ...antibody,
    ...commonFields(antibody),
    antigen: antibody.target || site.gene,
  });

  const normalizeOther = <T extends Exclude<RawResource, Paper | Antibody>>(
    entry: T,
  ) => ({
    ...entry,
    ...commonFields(entry),
  });

  const papers = data.papers.map(normalizePaper);
  const all: Resource[] = [
    ...papers,
    ...data.cellLines.map(normalizeOther),
    ...data.organisms.map(normalizeOther),
    ...data.datasets.map(normalizeOther),
    ...data.antibodies.map(normalizeAntibody),
    ...data.reagents.map(normalizeOther),
    ...data.tools.map(normalizeOther),
    ...data.patients.map(normalizeOther),
    ...data.gaps.map(normalizeOther),
  ];
  const byId: ReadonlyMap<string, Resource> = new Map(
    all.map((entry) => [entry.id, entry]),
  );

  const citationIndex = indexPublications(
    papers,
    data.citationStubs.map(materializeUrl),
  );
  function citation(id: CitationId): Publication {
    const pub = citationIndex.get(id);
    if (!pub) throw new Error(`Unknown publication: ${id}`);
    return pub;
  }

  const areasById = new Map<Area, Content["taxonomy"]["areas"][number]>(
    taxonomy.areas.map((a) => [a.id, a]),
  );
  function area(id: Area) {
    const label = areasById.get(id);
    if (!label) throw new Error(`Unknown research area: ${id}`);
    return label;
  }

  function publicationsOf(entry: Resource): Set<Publication> {
    return new Set<Publication>([
      ...(entry.type === "paper" ? [entry] : []),
      ...entry.refs.map(citation),
      ...eligibleUses(entry)
        .flatMap(citationIds)
        .map((id) => citationIndex.get(id))
        .filter((pub) => pub !== undefined),
    ]);
  }

  const publicationsByEntryId = new Map(
    all.map((entry) => [entry.id, publicationsOf(entry)]),
  );

  function relatedTo(resource: Resource) {
    const cited = publicationsByEntryId.get(resource.id);
    const others = all.filter((entry) => entry.id !== resource.id);
    const linked = cited?.size
      ? others.filter((entry) => {
          const pubs = publicationsByEntryId.get(entry.id);
          if (!pubs) return false;
          for (const pub of pubs) {
            if (cited.has(pub)) return true;
          }
          return false;
        })
      : [];
    const linkedSet = new Set(linked);
    const same = others
      .filter(
        (entry) =>
          entry.type !== "paper" &&
          !linkedSet.has(entry) &&
          entry.areas.some((id) => resource.areas.includes(id)),
      )
      .slice(0, 6);
    return { linked, same };
  }

  return {
    site,
    taxonomy,
    asOf: data.asOf,
    places: data.places ?? [],
    collaborations: data.collaborations ?? [],
    all,
    byId,
    citation,
    relatedTo,
    area,
  };
}

export type Catalog = ReturnType<typeof createCatalog>;
