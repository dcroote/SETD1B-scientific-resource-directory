/* Site settings for the example directory. See content/config.ts for what each one does.
   The gene symbol is a made-up fixture, so the tests can tell the configured gene apart from
   anything else on the page. */
import type { SiteConfig } from "../../src/types.ts";

const gene = "EXMPL1";
const pubmedUrl = `https://pubmed.ncbi.nlm.nih.gov/?term=${gene}`;

export const site = {
  gene,
  title: `${gene} Example Resource Directory`,
  description: `An example directory of ${gene} research, built from placeholder records.`,
  organization: { name: "Example Foundation", url: "https://example.org" },
  condition: {
    name: `${gene}-related example disorder`,
    omim: "000000",
  },
  pubmedUrl,
  scopeNote: `Placeholder records only. <a href="${pubmedUrl}" target="_blank" rel="noopener">Search PubMed</a>.`,
  targetAntibodyLabel: "Other target",
  // Each color is [light theme, dark theme]; the page's theme-color is `bg`.
  palette: {
    bg: ["#f4f7fa", "#12171c"],
    "bg-top": ["#f9fbfd", "#151b21"],
    "bg-bottom": ["#eef2f6", "#0f1418"],
    surface: ["#fff", "#1a2027"],
    sunk: ["#e8edf2", "#232a32"],
    line: ["#d5dde5", "#323b45"],
    ink: ["#1f2933", "#e3e8ee"],
    heading: ["#111a22", "#f2f5f8"],
    muted: ["#5b6876", "#9aa6b2"],
    accent: ["#1d5fa8", "#7fb2ec"],
    "accent-ink": ["#fff", "#12171c"],
    "accent-soft": ["#dce8f6", "#1f3247"],
    mark: ["#fbe7a1", "#4a3d12"],
  },
} satisfies SiteConfig;
