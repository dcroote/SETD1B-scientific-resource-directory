/* The directory's curated entries, one file per kind of record. Each record sits on one line
   (with its `uses` one per line) so each curation change is a short diff.
   Sources across the dataset: PubMed search "SETD1B" plus the synonym SET1B, MGI, IMPC,
   Thermo Fisher, Human Protein Atlas, Addgene, Cellosaurus, SFARI Gene, Simons Searchlight,
   CiteAb, vendor citation lists and setd1bresearch.org. */
import type { DirectoryData } from "../../src/types.ts";
import { antibodies } from "./antibodies.ts";
import { citationStubs } from "./citations.ts";
import { datasets } from "./datasets.ts";
import { gaps } from "./gaps.ts";
import { models } from "./models.ts";
import { papers } from "./papers.ts";
import { partners } from "./partners.ts";
import { reagents } from "./reagents.ts";
import { references } from "./references.ts";
import { services } from "./services.ts";

// UTC time of the last change to entry data. The build copies it into the page's JSON-LD.
const asOf = "2026-11-29T22:08Z";

// Returns a fresh copy, so callers (and tests) may change the result freely.
// The records are plain JSON, so a JSON round trip copies them in any environment.
export function createDirectoryData(): DirectoryData {
  const data: DirectoryData = {
    papers,
    models,
    datasets,
    antibodies,
    reagents,
    references,
    services,
    partners,
    gaps,
    citationStubs,
    asOf,
  };
  return JSON.parse(JSON.stringify(data)) as DirectoryData;
}
