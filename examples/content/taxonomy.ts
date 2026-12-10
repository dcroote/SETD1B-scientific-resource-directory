/* The example directory's taxonomy. It differs from content/taxonomy.ts on purpose, so the
   engine is built and tested against a second shape: different research areas, paper groups,
   and reagent classes. */
import type { TaxonomyShape } from "../../src/types.ts";

export const taxonomy = {
  areas: [
    { id: "clinical", name: "Clinical features", short: "Clinical" },
    { id: "models", name: "Disease models", short: "Models" },
  ],
  paperGroups: {
    patients: { name: "EXMPL1 patients", clinical: true },
    lab: { name: "Lab studies", clinical: false },
  },
  reagentClasses: {
    crispr: "CRISPR",
    other: "Other reagents",
  },
} as const satisfies TaxonomyShape;
