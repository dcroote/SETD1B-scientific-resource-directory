/* Runtime entry point for this directory's content: site settings, taxonomy, and data.
   The build also reads logo.svg and favicon.svg directly, and src/types.ts imports
   taxonomy.ts for literal type inference. */
import type { Content } from "../../src/types.ts";
import { site } from "./config.ts";
import { data } from "./data/index.ts";
import { taxonomy } from "./taxonomy.ts";

export const content = { site, taxonomy, data } satisfies Content;
