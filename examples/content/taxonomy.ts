/* The example directory's taxonomy. It differs from content/taxonomy.ts on purpose, so the
   engine is built and tested against a second shape: no area includes finer-grained ids,
   and the paper groups and reagent classes use other ids. */
import type { AreaDefinition } from "../../src/types.ts";

export const AREAS = [
  { id: "clinical", name: "Clinical features", short: "Clinical" },
  { id: "models", name: "Disease models", short: "Models" },
] as const satisfies readonly AreaDefinition[];

export const PAPER_GROUPS = {
  patients: { name: "EXMPL1 patients", clinical: true },
  lab: { name: "Lab studies", clinical: false },
} as const;

export const REAGENT_CLASSES = {
  crispr: "CRISPR",
  other: "Other reagents",
} as const;
