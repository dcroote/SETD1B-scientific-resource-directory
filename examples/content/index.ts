/* Everything the engine needs to know about this directory. The page, the build and the
   tests read this folder only through this file. */
import type { Content } from "../../src/types.ts";
import { site } from "./config.ts";
import { data } from "./data/index.ts";
import { taxonomy } from "./taxonomy.ts";

export const content = { site, taxonomy, data } satisfies Content;
