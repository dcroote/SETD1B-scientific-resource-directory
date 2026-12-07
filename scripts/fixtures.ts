// Records for tests to add to a directory's data, so each test creates what it exercises
// instead of relying on what a particular directory has curated. Their ids come from the
// active taxonomy, so they fit content/ and examples/content/ alike.
import { content } from "#content/index.ts";
import type {
  Antibody,
  CellLine,
  Dataset,
  Organism,
  Paper,
  PaperGroup,
  Reagent,
  ReagentClass,
  Tool,
  ToolKind,
} from "../src/types.ts";

const { areas, paperGroups, reagentClasses } = content.taxonomy;
export const area = areas[0].id;
export const reagentClass = Object.keys(reagentClasses)[0] as ReagentClass;
// A lab-study group, so a fixture paper keeps the species it is given.
function pickLabGroup(): PaperGroup {
  const groups = Object.keys(paperGroups) as PaperGroup[];
  const group =
    groups.find((group) => !paperGroups[group].clinical) ?? groups[0];
  if (!group) throw new Error("The taxonomy lists no paper groups");
  return group;
}
const labGroup = pickLabGroup();

const link = (id: string) => `https://directory.test/${id}`;

export function fixturePaper(
  id: string,
  pmid: number,
  species = ["Mouse"],
): Paper & { pmid: number } {
  return {
    type: "paper",
    id,
    pmid,
    year: 2026,
    au: "Fixture A",
    authors: ["Fixture A", "Fixture B"],
    title: `Fixture paper ${id}`,
    jr: "Fixture journal",
    url: link(id),
    group: labGroup,
    kind: "Fixture study",
    areas: [area],
    species,
  };
}

// Species come from `react`, as for curated antibodies.
export function fixtureAntibody(id: string, react = "Human, mouse"): Antibody {
  return {
    type: "antibody",
    id,
    name: id,
    brand: "Fixture Antibodies",
    host: "Rabbit polyclonal",
    apps: "WB",
    react,
    access: "vendor",
    where: "Fixture vendor",
    url: link(id),
    areas: [area],
  };
}

// `name` is HTML, as for curated cell lines and organisms.
function modelFields(id: string, name: string, species: string[]) {
  return {
    id,
    name,
    plain: name,
    what: "Model fixture",
    species,
    access: "repository" as const,
    where: "Fixture repository",
    url: link(id),
    areas: [area],
  };
}
export const fixtureCellLine = (id: string, name: string): CellLine => ({
  type: "cell-line",
  ...modelFields(id, name, ["Human"]),
});
export const fixtureOrganism = (id: string, name: string): Organism => ({
  type: "organism",
  ...modelFields(id, name, ["Mouse"]),
});

export function fixtureReagent(id: string, species: string[]): Reagent {
  return {
    type: "reagent",
    id,
    rclass: reagentClass,
    name: `Fixture reagent ${id}`,
    what: "Reagent fixture",
    species,
    access: "vendor",
    where: "Fixture vendor",
    url: link(id),
    areas: [area],
  };
}

export function fixtureDataset(id: string, species = ["Human"]): Dataset {
  return {
    type: "dataset",
    id,
    name: `Fixture dataset ${id}`,
    what: "Dataset fixture",
    species,
    access: "open",
    where: "Fixture repository",
    url: link(id),
    areas: [area],
  };
}

export function fixtureTool(id: string, kind: ToolKind): Tool {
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
  };
}
