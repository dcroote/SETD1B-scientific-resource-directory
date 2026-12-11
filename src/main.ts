import { content } from "#content/index.ts";
import { createCatalog } from "./catalog.ts";
import { startDirectory } from "./app.ts";
import { startMap } from "./map.ts";

const catalog = createCatalog(content);
startDirectory(catalog, document);
startMap(catalog, document);
