/* Who this directory is for and what it covers. The build fills the page's title, metadata,
   JSON-LD, header and footer from these values, and the directory uses them in its text.
   Branding lives beside this file: brand.css (palette), logo.svg and favicon.svg. */
import type { SiteConfig } from "../src/types.ts";

const gene = "SETD1B";
const pubmedUrl = "https://pubmed.ncbi.nlm.nih.gov/?term=SETD1B";

// PubMed coverage at the last literature search. Update these with each new search.
const pubmed = { total: 127, cancer: 32, passing: 50 };

// Browser storage key for the light/dark choice.
export const themeStorageKey = "setd1b-theme";

export const site = {
  gene,
  title: `${gene} Scientific Resource Directory`,
  description: `A curated directory of ${gene} research: published papers, mouse and human cell models, antibodies and other reagents, datasets and clinical references, with the published evidence behind each tool and where to get it.`,
  organization: {
    name: "SETD1B Research Foundation",
    url: "https://setd1bresearch.org",
  },
  condition: {
    name: "SETD1B-related neurodevelopmental disorder",
    alternateName:
      "Intellectual developmental disorder with seizures and language delay (IDDSELD)",
    omim: "619000",
  },
  pubmedUrl,
  // Shown below the table: what the directory leaves out, and why. HTML.
  scopeNote: `The ${pubmed.cancer} ${gene} cancer papers are not listed here as literature — they fall outside this directory’s focus — but ${gene} reagents and cell lines mined from the ones with readable full text have been added to Reagents and Models. ${pubmed.passing} further papers mention ${gene} only in passing, out of ${pubmed.total} PubMed results. <a href="${pubmedUrl}" target="_blank" rel="noopener">See all on PubMed</a>.`,
  // Row label for antibodies with a `target`, which detect something other than the gene's protein.
  targetAntibodyLabel: "Histone mark",
} satisfies SiteConfig;
