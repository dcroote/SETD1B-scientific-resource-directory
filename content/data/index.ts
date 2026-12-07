/* The directory's curated entries, one file per kind of record. Each record sits on one line
   (with its `uses` one per line) so each curation change is a short diff.
   Sources across the dataset: PubMed search "SETD1B" plus the synonym SET1B, MGI, IMPC,
   Thermo Fisher, Human Protein Atlas, Addgene, Cellosaurus, SFARI Gene, Simons Searchlight,
   the Antibody Registry, vendor citation lists and setd1bresearch.org. */
import type { DirectoryData } from "../../src/types.ts";
import { antibodies } from "./antibodies.ts";
import { citationStubs } from "./citations.ts";
import { datasets } from "./datasets.ts";
import { gaps } from "./gaps.ts";
import { models } from "./models.ts";
import { papers } from "./papers.ts";
import { reagents } from "./reagents.ts";
import { references } from "./references.ts";
import { services } from "./services.ts";

// UTC time of the last change to entry data. The build copies it into the page's JSON-LD.
const asOf = "2026-12-07T02:15Z";

export const data: DirectoryData = {
  papers,
  models,
  datasets,
  antibodies,
  reagents,
  references,
  services,
  gaps,
  citationStubs,
  asOf,
};
