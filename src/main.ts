import { content } from "#content/index.ts";
import { createCatalog } from "./catalog.ts";
import { startDirectory } from "./app.ts";

startDirectory(createCatalog(content), document);
