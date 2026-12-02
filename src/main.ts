import { createDirectoryData } from "../content/data/index.ts";
import { createCatalog } from "./catalog.ts";
import { startDirectory } from "./app.ts";

const catalog = createCatalog(createDirectoryData());
startDirectory(catalog, document);
