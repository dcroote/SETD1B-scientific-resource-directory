/* Site settings for the example directory. See content/config.ts for what each one does.
   The gene symbol is a made-up fixture, so a test can tell it apart from anything else on the
   page: a page built from this folder must name EXMPL1 and never the published gene. */
import type { SiteConfig } from "../../src/types.ts";

const gene = "EXMPL1";
const pubmedUrl = "https://pubmed.ncbi.nlm.nih.gov/?term=EXMPL1";

export const themeStorageKey = "exmpl1-theme";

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
} satisfies SiteConfig;
