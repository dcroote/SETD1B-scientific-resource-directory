/* The example directory's taxonomy. It differs from content/taxonomy.ts on purpose, so the
   engine is built and tested against a second shape: no area aliases, and the paper groups
   and reagent classes use other ids. */
export const taxonomy = {
  areas: [
    { id: "clinical", name: "Clinical features", short: "Clinical" },
    { id: "models", name: "Disease models", short: "Models" },
  ],
  areaAliases: {},
  paperGroups: {
    patients: { name: "EXMPL1 patients", clinical: true },
    lab: { name: "Lab studies", clinical: false },
  },
  reagentClasses: {
    crispr: "CRISPR",
    other: "Other reagents",
  },
} as const;
