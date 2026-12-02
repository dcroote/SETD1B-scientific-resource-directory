// Records for tests to add to a directory's data, so each test creates what it exercises
// instead of relying on what a particular directory has curated. Their ids come from the
// active taxonomy, so they fit content/ and examples/content/ alike.
import { AREAS, PAPER_GROUPS, REAGENT_CLASSES } from "#content/taxonomy.ts";
import type {
  Antibody,
  Dataset,
  Paper,
  PaperGroup,
  Reagent,
  ReagentClass,
} from "../src/types.ts";

export const area = AREAS[0].id;
export const reagentClass = Object.keys(REAGENT_CLASSES)[0] as ReagentClass;
// A lab-study group, so a fixture paper keeps the species it is given.
function pickLabGroup(): PaperGroup {
  const groups = Object.keys(PAPER_GROUPS) as PaperGroup[];
  const group =
    groups.find((group) => !PAPER_GROUPS[group].clinical) ?? groups[0];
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
    col: "reagents",
  };
}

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
    col: "reagents",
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
    col: "data",
  };
}
