import { AREAS, PAPER_GROUPS } from "#content/taxonomy.ts";
import type {
  Area,
  AreaDefinition,
  CitationId,
  Column,
  Publication,
  CuratedArea,
  DirectoryData,
  Normalized,
  RawResource,
  Resource,
} from "./types.ts";

export const COLUMNS = [
  "reports",
  "studies",
  "mouse",
  "organisms",
  "cells",
  "patient",
  "reagents",
  "data",
] as const satisfies readonly Column[];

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
  if (resource.type === "paper" && PAPER_GROUPS[resource.group].clinical)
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

// Each research area files its own id and any finer-grained ids it includes.
const areaDefinitions: readonly AreaDefinition<Area, CuratedArea>[] = AREAS;
const areaByCuratedId = new Map<CuratedArea, Area>(
  areaDefinitions.flatMap((area) => [
    [area.id, area.id] as const,
    ...(area.includes ?? []).map((id) => [id, area.id] as const),
  ]),
);
function areaOf(id: CuratedArea): Area {
  const area = areaByCuratedId.get(id);
  if (!area) throw new Error("Unknown research area: " + id);
  return area;
}
const areasOf = (areas: CuratedArea[]) => [...new Set(areas.map(areaOf))];

function normalize<T extends RawResource>(entry: T): Normalized<T>;
function normalize(entry: RawResource): Normalized<RawResource> {
  const col =
    entry.type === "paper"
      ? PAPER_GROUPS[entry.group].clinical
        ? "reports"
        : "studies"
      : entry.col;
  return {
    ...entry,
    col,
    areas: areasOf(entry.areas),
    refs: entry.refs ?? [],
    species: entry.species ?? deriveSpecies(entry),
  };
}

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
  const citation = indexPublications(papers, data.citationStubs);
  const areasById = new Map<string, (typeof AREAS)[number]>(
    AREAS.map((a) => [a.id, a]),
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
    AREAS,
    asOf: data.asOf,
    fullTextPapers: papers.filter((paper) => paper.fulltext === true).length,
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
    relatedTo,
    area,
  };
}
export type Catalog = ReturnType<typeof createCatalog>;
