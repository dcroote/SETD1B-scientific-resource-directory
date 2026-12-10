/* Who this directory is for and what it covers. The build fills the page's title, metadata,
   JSON-LD, header and footer from these values, and the directory uses them in its text.
   The logo and favicon live beside this file: logo.svg and favicon.svg. */
import type { SiteConfig } from "../src/types.ts";

const gene = "SETD1B";
const pubmedUrl = `https://pubmed.ncbi.nlm.nih.gov/?term=${gene}`;

export const site = {
  gene,
  title: `${gene} Scientific Resource Directory`,
  description: `A curated directory of ${gene} research: published papers, human and mouse cell lines, animal models, antibodies and other reagents, datasets, databases and software, with the published evidence behind each tool and where to get it.`,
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
  scopeNote: `${gene} cancer papers and papers that only mention ${gene} in passing are left out of Papers (<a href="${pubmedUrl}" target="_blank" rel="noopener">see them on PubMed</a>), but reagents and cell lines from the cancer papers with readable full text are in Reagents and Cell lines.`,
  // Row label for antibodies with a `target`, which detect something other than the gene's protein.
  targetAntibodyLabel: "Histone mark",
  /* Brand palette, sampled from setd1bresearch.org: warm paper ground, charcoal ink,
     gold-brown link accent. Each color is [light theme, dark theme]; the page's
     theme-color is `bg`. */
  palette: {
    bg: ["#f9f6f2", "#1a1714"],
    "bg-top": ["#fdfbf8", "#1d1a16"],
    "bg-bottom": ["#f6f2ee", "#171512"],
    surface: ["#fffdfa", "#221e1a"],
    sunk: ["#f1ece5", "#2a2520"],
    line: ["#e3dbd0", "#3a332c"],
    ink: ["#262626", "#ece6dd"],
    heading: ["#1d1d1d", "#f6f1ea"],
    muted: ["#6a6259", "#a99f93"],
    accent: ["#76602a", "#d3b46e"],
    "accent-ink": ["#fff", "#1a1714"],
    "accent-soft": ["#efe6d2", "#3a301c"],
    mark: ["#f3e3b8", "#4a3b17"],
  },
} satisfies SiteConfig;
