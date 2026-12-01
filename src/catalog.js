const INV = (() => {
  const { citationStubs, ...catalog } = DIRECTORY_DATA;
  const all = [
    ...catalog.papers,
    ...catalog.models,
    ...catalog.datasets,
    ...catalog.antibodies,
    ...catalog.reagents,
    ...catalog.references,
    ...catalog.services,
    ...catalog.gaps,
  ];

  // Research areas consolidated in November 2026.
  const areaAliases = {
    germline: "devrepro",
    embryo: "devrepro",
    blood: "bloodstress",
    stress: "bloodstress",
  };
  for (const resource of [...all, ...catalog.partners]) {
    if (resource.areas)
      resource.areas = [
        ...new Set(resource.areas.map((a) => areaAliases[a] || a)),
      ];
  }
  for (const paper of catalog.papers) {
    paper.col = ["disorder", "cohort"].includes(paper.group)
      ? "reports"
      : "studies";
  }

  const SPECIES_ORDER = [
    "Human",
    "Mouse",
    "Rat",
    "Monkey",
    "Zebrafish",
    "Xenopus",
    "Drosophila",
    "C. elegans",
    "Yeast",
  ];
  const speciesByName = new Map(
    SPECIES_ORDER.map((name) => [name.toLowerCase(), name]),
  );
  function deriveSpecies(resource) {
    if (resource.type === "paper" && resource.group !== "biology")
      return ["Human"];
    if (resource.type === "model" && resource.organism) {
      const firstWord = resource.organism.split(" ")[0].toLowerCase();
      return [speciesByName.get(firstWord) || resource.organism];
    }
    if (resource.type === "antibody") {
      const words = (resource.react || "").toLowerCase().split(/[^a-z]+/);
      return [
        ...new Set(
          words.map((word) => speciesByName.get(word)).filter(Boolean),
        ),
      ];
    }
    return [];
  }
  for (const resource of all) {
    resource.refs ??= [];
    resource.species ??= deriveSpecies(resource);
  }

  const byPmid = Object.fromEntries(
    catalog.papers.map((paper) => [paper.pmid, paper]),
  );
  for (const paper of citationStubs) byPmid[paper.pmid] ??= paper;
  return { ...catalog, all, byPmid, SPECIES_ORDER };
})();
