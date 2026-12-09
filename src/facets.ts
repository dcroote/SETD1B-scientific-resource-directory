import { sortSpecies, type Catalog } from "./catalog.ts";
import { EVIDENCE_LEVELS } from "./evidence.ts";
import { ACCESS, accessFor, type DirectoryRow } from "./presentation.ts";

export const FACET_KEYS = ["areas", "access", "sp", "ev", "rtype"] as const;
export type FacetKey = (typeof FACET_KEYS)[number];

export interface FacetOption {
  readonly id: string;
  readonly name: string;
}

export interface Facet {
  readonly options: readonly FacetOption[];
  readonly values: (row: DirectoryRow) => string[];
}

export type Facets = Record<FacetKey, Facet>;

export interface FilterChip {
  key: FacetKey;
  value: string;
  label: string;
}

export function isFacetKey(value: string | undefined): value is FacetKey {
  return value !== undefined && FACET_KEYS.some((key) => key === value);
}

export function createFacets(catalog: Catalog): Facets {
  const species = sortSpecies([
    ...new Set(catalog.all.flatMap((r) => r.species)),
  ]).map((name) => ({ id: name, name }));
  return {
    areas: { options: catalog.taxonomy.areas, values: (r) => r.areas },
    access: {
      options: ACCESS,
      values: (r) => {
        const access = accessFor(r);
        return access ? [access.id] : [];
      },
    },
    sp: { options: species, values: (r) => r.species },
    ev: {
      options: EVIDENCE_LEVELS.map(({ score, name }) => ({
        id: String(score),
        name,
      })),
      values: (r) => (r.evidence ? [String(r.evidence.score)] : []),
    },
    rtype: {
      options: [
        { id: "antibody", name: "Antibodies" },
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
  };
}

// A filter applies when every row has a value and at least one choice narrows the tab.
export function facetApplies(
  rows: readonly DirectoryRow[],
  valuesOf: (row: DirectoryRow) => string[],
): boolean {
  const valuesByRow = rows.map(valuesOf);
  if (valuesByRow.some((values) => !values.length)) return false;
  const choices = new Set(valuesByRow.flat());
  return [...choices].some((choice) =>
    valuesByRow.some((values) => !values.includes(choice)),
  );
}

export function activeFilterChips(
  filters: Record<FacetKey, ReadonlySet<string>>,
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
