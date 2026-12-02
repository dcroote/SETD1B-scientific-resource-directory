/* How this directory sorts its records. The ids here become the allowed values in the
   data files (`areas`, `group`, `rclass`), so TypeScript flags any record that uses an id
   not listed below. */
export const taxonomy = {
  // Research areas, shown as the Research area filter and as chips on each row.
  areas: [
    { id: "clinical", name: "Clinical features & genetics", short: "Clinical" },
    { id: "neuro", name: "Brain & neurons", short: "Brain" },
    {
      id: "devrepro",
      name: "Development & reproduction",
      short: "Development",
    },
    {
      id: "bloodstress",
      name: "Blood, cancer & cell stress",
      short: "Blood & stress",
    },
    { id: "mechanism", name: "Complex & mechanism", short: "Mechanism" },
    { id: "tools", name: "Tools", short: "Tools" },
  ],
  // Finer-grained ids curators may also use in `areas`, and the area each is filed under.
  areaAliases: {
    germline: "devrepro",
    embryo: "devrepro",
    blood: "bloodstress",
    stress: "bloodstress",
  },
  /* Paper groups. `clinical` papers describe people: they appear as clinical reports and
     their species is Human. Other papers appear as lab studies and list the species they
     studied. */
  paperGroups: {
    disorder: { name: "SETD1B patients", clinical: true },
    cohort: { name: "Multi-gene studies", clinical: true },
    biology: { name: "Core biology", clinical: false },
  },
  // Reagent classes other than antibodies, shown in the Reagent type filter.
  reagentClasses: {
    rnai: "Knockdown (RNAi)",
    crispr: "CRISPR",
    expr: "Expression constructs",
    qpcr: "qPCR primers",
    insitu: "In situ probes",
    other: "Control lysates",
  },
} as const;
