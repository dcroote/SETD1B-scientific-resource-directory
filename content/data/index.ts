/* The directory's curated entries, one file per kind of record. Each record sits on one line
   (with its `uses` one per line) so each curation change is a short diff.
   Sources across the dataset: PubMed search "SETD1B" plus the synonym SET1B, MGI, IMPC,
   Thermo Fisher, Human Protein Atlas, Addgene, Cellosaurus, SFARI Gene, Simons Searchlight,
   the Antibody Registry, vendor citation lists and setd1bresearch.org. */
import type { DirectoryData } from "../../src/types.ts";
import { antibodies } from "./antibodies.ts";
import { cellLines } from "./cell-lines.ts";
import { citationStubs } from "./citations.ts";
import { datasets } from "./datasets.ts";
import { gaps } from "./gaps.ts";
import { organisms } from "./organisms.ts";
import { papers } from "./papers.ts";
import { reagents } from "./reagents.ts";
import { patients } from "./patients.ts";
import { collaborations, places } from "./places.ts";
import { tools } from "./tools.ts";

// UTC time of the last change to entry data. The build copies it into the page's JSON-LD.
const asOf = "2026-12-07T22:46Z";

export const data: DirectoryData = {
  papers,
  cellLines,
  organisms,
  datasets,
  antibodies,
  reagents,
  tools,
  patients,
  gaps,
  citationStubs,
  places,
  collaborations,
  asOf,
};
