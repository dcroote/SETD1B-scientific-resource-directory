import { compareSpecies, sortSpecies } from "./catalog.ts";
import { accessFor, titleOf, type DirectoryRow } from "./presentation.ts";

function compareSpeciesList(
  a: readonly string[],
  b: readonly string[],
): number {
  const sa = sortSpecies(a);
  const sb = sortSpecies(b);
  for (const [i, x] of sa.entries()) {
    const y = sb[i];
    if (y === undefined) return 1;
    const diff = compareSpecies(x, y);
    if (diff) return diff;
  }
  return sa.length - sb.length;
}

const compareNumber = (a: number, b: number) => a - b;
const compareString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export type SortDir = "asc" | "desc";

function byValue<T>(
  get: (row: DirectoryRow) => T | null,
  compare: (a: T, b: T) => number,
) {
  return (a: DirectoryRow, b: DirectoryRow, dir: SortDir): number => {
    const x = get(a);
    const y = get(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return compare(x, y) * (dir === "asc" ? 1 : -1);
  };
}

const comparators = {
  az: byValue((r) => titleOf(r).toLowerCase(), compareString),
  species: byValue(
    (r) => (r.species.length ? r.species : null),
    compareSpeciesList,
  ),
  year: byValue((r) => r.year || null, compareNumber),
  access: byValue((r) => accessFor(r)?.rank ?? null, compareNumber),
  evidence: byValue(
    ({ evidence }) =>
      evidence ? evidence.score * 1000 + evidence.eligibleCount : null,
    compareNumber,
  ),
};

export type SortKey = keyof typeof comparators;

export interface Sort {
  readonly key: SortKey;
  readonly dir: SortDir;
}

export const DEFAULT_SORT: Sort = { key: "year", dir: "desc" };

export type OptionalColumn = "species" | "evidence";

export interface MobileSortOption extends Sort {
  readonly label: string;
}

export const MOBILE_SORT_OPTIONS: readonly MobileSortOption[] = [
  { key: "year", dir: "desc", label: "Newest first" },
  { key: "year", dir: "asc", label: "Oldest first" },
  { key: "evidence", dir: "desc", label: "Strongest evidence" },
  { key: "az", dir: "asc", label: "Name (A–Z)" },
  { key: "az", dir: "desc", label: "Name (Z–A)" },
  { key: "species", dir: "asc", label: "Species" },
  { key: "access", dir: "asc", label: "How to get it" },
];

export function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && Object.hasOwn(comparators, value);
}

export function isSort(value: unknown): value is Sort {
  return (
    typeof value === "object" &&
    value !== null &&
    "key" in value &&
    isSortKey(value.key) &&
    "dir" in value &&
    (value.dir === "asc" || value.dir === "desc")
  );
}

export function defaultSortDir(key: SortKey): SortDir {
  return key === "year" || key === "evidence" ? "desc" : "asc";
}

export function compareRows(
  a: DirectoryRow,
  b: DirectoryRow,
  sort: Sort,
): number {
  return comparators[sort.key](a, b, sort.dir) || (b.year || 0) - (a.year || 0);
}

function isColumnVisible(
  key: SortKey,
  visibleColumns: Record<OptionalColumn, boolean>,
): boolean {
  const visible: Partial<Record<SortKey, boolean>> = visibleColumns;
  return visible[key] !== false;
}

export function sortForColumns(
  sort: Sort,
  visibleColumns: Record<OptionalColumn, boolean>,
): Sort {
  return isColumnVisible(sort.key, visibleColumns) ? sort : DEFAULT_SORT;
}

export function sortOptionValue(sort: Sort): string {
  return `${sort.key}:${sort.dir}`;
}

export function mobileSortOptions(
  visibleColumns: Record<OptionalColumn, boolean>,
): readonly MobileSortOption[] {
  return MOBILE_SORT_OPTIONS.filter((option) =>
    isColumnVisible(option.key, visibleColumns),
  );
}

export function mobileSortFor(value: string): Sort | undefined {
  const option = MOBILE_SORT_OPTIONS.find((o) => sortOptionValue(o) === value);
  return option ? { key: option.key, dir: option.dir } : undefined;
}
