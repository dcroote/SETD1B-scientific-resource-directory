/* How this directory sorts its records. The ids here become the allowed values in the
   data files (`areas`, `group`, `rclass`), so TypeScript flags any record that uses an id
   not listed below. */
import type { AreaDefinition } from "../src/types.ts";

/* Research areas, shown as the Research area filter and as chips on each row.
   `includes` lists finer-grained ids that curators may use in `areas`; the directory files
   those records under the broader area. */
export const AREAS = [
  { id: "clinical", name: "Clinical features & genetics", short: "Clinical" },
  { id: "neuro", name: "Brain & neurons", short: "Brain" },
  {
    id: "devrepro",
    name: "Development & reproduction",
    short: "Development",
    includes: ["germline", "embryo"],
  },
  {
    id: "bloodstress",
    name: "Blood, cancer & cell stress",
    short: "Blood & stress",
    includes: ["blood", "stress"],
  },
  { id: "mechanism", name: "Complex & mechanism", short: "Mechanism" },
  { id: "tools", name: "Tools", short: "Tools" },
] as const satisfies readonly AreaDefinition[];

/* Paper groups. `clinical` papers describe people: they appear as clinical reports and their
   species is Human. Other papers appear as lab studies and list the species they studied. */
export const PAPER_GROUPS = {
  disorder: { name: "SETD1B patients", clinical: true },
  cohort: { name: "Multi-gene studies", clinical: true },
  biology: { name: "Core biology", clinical: false },
} as const;

/* Reagent classes other than antibodies, shown in the Reagent type filter. */
export const REAGENT_CLASSES = {
  rnai: "Knockdown (RNAi)",
  crispr: "CRISPR",
  expr: "Expression constructs",
  qpcr: "qPCR primers",
  insitu: "In situ probes",
  other: "Control lysates",
} as const;
