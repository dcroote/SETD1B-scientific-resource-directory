import { createDirectoryData } from "./data.ts";
import { createCatalog } from "./catalog.ts";
import { startDirectory } from "./app.ts";

const catalog = createCatalog(createDirectoryData());
startDirectory(catalog, document);
