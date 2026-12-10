import { sortSpecies, type Catalog } from "./catalog.ts";
import { EVIDENCE_LEVELS } from "./evidence.ts";
import { ACCESS, TYPE_PLURAL, accessFor } from "./presentation.ts";
import type { Query } from "./search.ts";
import type { Resource } from "./types.ts";

export const FACET_KEYS = ["areas", "rtype", "access", "sp", "ev"] as const;
export type FacetKey = (typeof FACET_KEYS)[number];

interface FacetOption {
  readonly id: string;
  readonly name: string;
}

export interface Facet {
  readonly label: string;
  readonly options: readonly FacetOption[];
  readonly values: (row: Resource) => readonly string[];
}

export type Facets = Record<FacetKey, Facet>;
export type FilterState = Record<FacetKey, Set<string>>;

export interface FilterChip {
  readonly key: FacetKey;
  readonly value: string;
  readonly label: string;
}

export function isFacetKey(value: unknown): value is FacetKey {
  return typeof value === "string" && FACET_KEYS.some((key) => key === value);
}

export function emptyFilters(): FilterState {
  return {
    areas: new Set(),
    rtype: new Set(),
    access: new Set(),
    sp: new Set(),
    ev: new Set(),
  };
}

export function createFacets(catalog: Catalog): Facets {
  const species = sortSpecies([
    ...new Set(catalog.all.flatMap((r) => r.species)),
  ]).map((name) => ({ id: name, name }));
  return {
    areas: {
      label: "Research area",
      options: catalog.taxonomy.areas,
      values: (r) => r.areas,
    },
    rtype: {
      label: "Reagent type",
      options: [
        { id: "antibody", name: TYPE_PLURAL.antibody },
        ...Object.entries(catalog.taxonomy.reagentClasses).map(
          ([id, name]) => ({ id, name }),
        ),
      ],
      values: (r) =>
        r.type === "antibody"
          ? ["antibody"]
          : r.type === "reagent"
            ? [r.rclass]
            : [],
    },
    access: {
      label: "How to get it",
      options: ACCESS,
      values: (r) => {
        const access = accessFor(r);
        return access ? [access.id] : [];
      },
    },
    sp: {
      label: "Species",
      options: species,
      values: (r) => r.species,
    },
    ev: {
      label: "Evidence of use",
      options: EVIDENCE_LEVELS.map(({ score, name }) => ({
        id: String(score),
        name,
      })),
      values: (r) => (r.evidence ? [String(r.evidence.score)] : []),
    },
  };
}

// A filter applies when every row has a value and at least one choice narrows the tab.
export function facetApplies(
  rows: readonly Resource[],
  valuesOf: (row: Resource) => readonly string[],
): boolean {
  const valuesByRow = rows.map(valuesOf);
  if (valuesByRow.some((values) => !values.length)) return false;
  const choices = new Set(valuesByRow.flat());
  return [...choices].some((choice) =>
    valuesByRow.some((values) => !values.includes(choice)),
  );
}

export function filterRows(
  rows: readonly Resource[],
  query: Pick<Query, "matches">,
  searchIndex: ReadonlyMap<string, string>,
  filters: Readonly<Record<FacetKey, ReadonlySet<string>>>,
  facets: Facets,
  tabFacets: readonly FacetKey[],
  skip?: FacetKey,
): Resource[] {
  const active = tabFacets.filter(
    (key) => key !== skip && filters[key].size > 0,
  );
  return rows.filter(
    (r) =>
      query.matches(searchIndex.get(r.id) ?? "") &&
      active.every((key) =>
        facets[key].values(r).some((value) => filters[key].has(value)),
      ),
  );
}

export function pruneFilters(
  filters: FilterState,
  activeFacets: readonly FacetKey[],
): void {
  for (const key of FACET_KEYS) {
    if (!activeFacets.includes(key)) filters[key].clear();
  }
}

export function activeFilterChips(
  filters: Readonly<Record<FacetKey, ReadonlySet<string>>>,
  facets: Facets,
): FilterChip[] {
  return FACET_KEYS.flatMap((key) => {
    const { options } = facets[key];
    return [...filters[key]].map((value) => ({
      key,
      value,
      label: options.find((opt) => opt.id === value)?.name ?? value,
    }));
  });
}
