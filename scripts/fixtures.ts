// Records and catalog builders for tests, so each test creates what it exercises
// instead of relying on what a particular directory has curated. Their ids come from the
// active taxonomy, so they fit content/ and examples/content/ alike.
import assert from "node:assert/strict";
import { content } from "#content/index.ts";
import { createCatalog, type Catalog } from "../src/catalog.ts";
import type {
  Access,
  Antibody,
  CellLine,
  Content,
  Dataset,
  DirectoryData,
  Doi,
  Gap,
  Organism,
  Paper,
  PaperGroup,
  PatientResource,
  RawPublication,
  Reagent,
  ReagentClass,
  Resource,
  Tool,
  Use,
} from "../src/types.ts";

function isKeyOf<T extends object>(
  obj: T,
  key: string | undefined,
): key is Extract<keyof T, string> {
  return key !== undefined && Object.hasOwn(obj, key);
}

export function omit<T extends object, K extends keyof T>(
  obj: T,
  ...keys: K[]
): Omit<T, K> {
  const copy = { ...obj };
  for (const key of keys) Reflect.deleteProperty(copy, key);
  return copy;
}

const { areas, paperGroups, reagentClasses } = content.taxonomy;
export const area = areas[0].id;

const firstReagentClass = Object.keys(reagentClasses)[0];
if (!isKeyOf(reagentClasses, firstReagentClass))
  throw new Error("The taxonomy lists no reagent classes");
export const reagentClass: ReagentClass = firstReagentClass;

// A lab-study group, so a fixture paper keeps the species it is given.
const paperGroupKeys = Object.keys(paperGroups).filter((k): k is PaperGroup =>
  isKeyOf(paperGroups, k),
);
const resolvedLabGroup =
  paperGroupKeys.find((group) => !paperGroups[group].clinical) ??
  paperGroupKeys[0];
if (!resolvedLabGroup) throw new Error("The taxonomy lists no paper groups");
const labGroup: PaperGroup = resolvedLabGroup;

const link = (id: string) => `https://directory.test/${id}`;
let nextPmid = 99000001;

type ListedOverride<T> = Omit<Partial<T>, "type" | "id" | "access" | "url"> & {
  access?: Access;
  url?: string | undefined;
};

type PubOverride<T> = Omit<
  Partial<T>,
  "type" | "id" | "pmid" | "doi" | "url"
> & {
  pmid?: number | undefined;
  doi?: Doi | undefined;
  url?: string | undefined;
};

function resolveAccess(
  id: string,
  defaultAccess: Exclude<Access, "authors">,
  overrides?: { access?: Access; url?: string | undefined },
):
  | { access: Exclude<Access, "authors">; url: string }
  | { access: "authors"; url?: string } {
  const access = overrides?.access ?? defaultAccess;
  if (access === "authors") {
    return overrides?.url !== undefined
      ? { access: "authors", url: overrides.url }
      : { access: "authors" };
  }
  return { access, url: overrides?.url ?? link(id) };
}

function resolvePubId(overrides: {
  pmid?: number | undefined;
  doi?: Doi | undefined;
}): { pmid: number; doi?: Doi } | { pmid?: never; doi: Doi } {
  const { pmid, doi } = overrides;
  const resolvedPmid = "pmid" in overrides ? pmid : nextPmid++;
  if (resolvedPmid !== undefined) {
    return doi !== undefined
      ? { pmid: resolvedPmid, doi }
      : { pmid: resolvedPmid };
  }
  if (doi !== undefined) return { doi };
  return { pmid: nextPmid++ };
}

export function fixturePaper(
  id: string,
  overrides: PubOverride<Paper> & { pmid: undefined; doi: Doi },
): Paper;
export function fixturePaper(
  id: string,
  overrides?: PubOverride<Paper> & { pmid?: number },
): Paper & { pmid: number };
export function fixturePaper(
  id: string,
  overrides: PubOverride<Paper> = {},
): Paper {
  const resolvedUrl = "url" in overrides ? overrides.url : link(id);
  return {
    type: "paper",
    id,
    year: 2026,
    au: "Fixture A",
    authors: ["Fixture A", "Fixture B"],
    title: `Fixture paper ${id}`,
    jr: "Fixture journal",
    group: labGroup,
    kind: "Fixture study",
    areas: [area],
    species: ["Mouse"],
    ...omit(overrides, "pmid", "doi", "url"),
    ...resolvePubId(overrides),
    ...(resolvedUrl !== undefined && { url: resolvedUrl }),
  };
}

export function fixturePublication(
  overrides: PubOverride<RawPublication> & { pmid: undefined; doi: Doi },
): RawPublication;
export function fixturePublication(
  overrides?: PubOverride<RawPublication> & { pmid?: number },
): RawPublication & { pmid: number };
export function fixturePublication(
  overrides: PubOverride<RawPublication> = {},
): RawPublication {
  const resolvedUrl =
    "url" in overrides ? overrides.url : "https://directory.test/pub";
  return {
    au: "Fixture A",
    authors: ["Fixture A"],
    year: 2026,
    jr: "Fixture journal",
    ...omit(overrides, "pmid", "doi", "url"),
    ...resolvePubId(overrides),
    ...(resolvedUrl !== undefined && { url: resolvedUrl }),
  };
}

export function fixtureUse(
  overrides: Omit<Partial<Use>, "year"> & { year?: number | undefined } = {},
): Use {
  const resolvedYear = "year" in overrides ? overrides.year : 2026;
  return {
    status: "verified",
    au: "Fixture A",
    jr: "Fixture journal",
    app: "WB",
    src: "Fixture",
    ...omit(overrides, "year"),
    ...(resolvedYear !== undefined && { year: resolvedYear }),
  };
}

// Species come from `react`, as for curated antibodies.
export function fixtureAntibody(
  id: string,
  overrides: Partial<Omit<Antibody, "type" | "id">> = {},
): Antibody {
  return {
    type: "antibody",
    id,
    name: id,
    brand: "Fixture Antibodies",
    host: "Rabbit polyclonal",
    apps: "WB",
    react: "Human, mouse",
    access: "vendor",
    where: "Fixture vendor",
    url: link(id),
    areas: [area],
    ...overrides,
  };
}

// `name` is HTML, as for curated cell lines and organisms.
function modelFields(
  id: string,
  defaultName: string,
  defaultSpecies: string[],
  overrides: ListedOverride<CellLine | Organism>,
) {
  return {
    id,
    name: defaultName,
    what: "Model fixture",
    species: defaultSpecies,
    where: "Fixture repository",
    areas: [area],
    ...omit(overrides, "access", "url"),
    ...resolveAccess(id, "repository", overrides),
  };
}

export function fixtureCellLine(
  id: string,
  overrides: ListedOverride<CellLine> = {},
): CellLine {
  return {
    type: "cell-line",
    ...modelFields(id, `Fixture cell line ${id}`, ["Human"], overrides),
  };
}

export function fixtureOrganism(
  id: string,
  overrides: ListedOverride<Organism> = {},
): Organism {
  return {
    type: "organism",
    ...modelFields(id, `Fixture organism ${id}`, ["Mouse"], overrides),
  };
}

export function fixtureReagent(
  id: string,
  overrides: ListedOverride<Reagent> = {},
): Reagent {
  return {
    type: "reagent",
    id,
    rclass: reagentClass,
    name: `Fixture reagent ${id}`,
    what: "Reagent fixture",
    species: ["Human"],
    where: "Fixture vendor",
    areas: [area],
    ...omit(overrides, "access", "url"),
    ...resolveAccess(id, "vendor", overrides),
  };
}

export function fixtureDataset(
  id: string,
  overrides: Partial<Omit<Dataset, "type" | "id">> = {},
): Dataset {
  return {
    type: "dataset",
    id,
    name: `Fixture dataset ${id}`,
    what: "Dataset fixture",
    species: ["Human"],
    access: "open",
    where: "Fixture repository",
    url: link(id),
    areas: [area],
    ...overrides,
  };
}

export function fixtureTool(
  id: string,
  overrides: Partial<Omit<Tool, "type" | "id">> = {},
): Tool {
  const kind = overrides.kind ?? "database";
  return {
    type: "tool",
    kind,
    id,
    name: `Fixture ${kind} ${id}`,
    what: "Tool fixture",
    species: ["Human"],
    access: "open",
    where: "Fixture host",
    url: link(id),
    areas: [area],
    ...overrides,
  };
}

export function fixturePatient(
  id: string,
  overrides: Partial<Omit<PatientResource, "type" | "id">> = {},
): PatientResource {
  return {
    type: "patient",
    id,
    name: `Fixture patient resource ${id}`,
    what: "Patient resource fixture",
    species: ["Human"],
    access: "open",
    where: "Fixture clinic",
    url: link(id),
    areas: [area],
    ...overrides,
  };
}

export function fixtureGap(
  id: string,
  overrides: Partial<Omit<Gap, "type" | "id">> = {},
): Gap {
  return {
    type: "gap",
    id,
    name: `Fixture gap ${id}`,
    what: "Open need fixture",
    species: ["Human"],
    areas: [area],
    ...overrides,
  };
}

function emptyData(partial: Partial<DirectoryData> = {}): DirectoryData {
  return {
    papers: [],
    cellLines: [],
    organisms: [],
    datasets: [],
    antibodies: [],
    reagents: [],
    tools: [],
    patients: [],
    gaps: [],
    citationStubs: [],
    asOf: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

export function catalogOf(
  partialData: Partial<DirectoryData> = {},
  overrides: Partial<Omit<Content, "data">> = {},
): Catalog {
  return createCatalog({
    ...content,
    ...overrides,
    data: emptyData(partialData),
  });
}

export function entryById(catalog: Catalog, id: string): Resource {
  const entry = catalog.byId.get(id);
  assert.ok(entry, `missing fixture ${id}`);
  return entry;
}
