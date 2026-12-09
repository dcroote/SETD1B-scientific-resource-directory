import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { createCatalog, type Catalog } from "../src/catalog.ts";
import { comparisonHtml } from "../src/comparison.ts";
import { detailHtml } from "../src/details.ts";
import { evaluateEvidence } from "../src/evidence.ts";
import type { DirectoryRow } from "../src/presentation.ts";
import { createQuery, searchText } from "../src/search.ts";
import type {
  CellLine,
  DirectoryData,
  PatientResource,
  Use,
} from "../src/types.ts";
import {
  area,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureOrganism,
  fixturePaper,
} from "./fixtures.ts";

function buildCatalog(
  mutate: (data: DirectoryData) => void,
  gene?: string,
): Catalog {
  const data = structuredClone(content.data);
  mutate(data);
  const site = gene ? { ...content.site, gene } : content.site;
  return createCatalog({ ...content, site, data });
}

function rowOf(catalog: Catalog, id: string): DirectoryRow {
  const resource = catalog.all.find((r) => r.id === id);
  assert.ok(resource, `missing resource ${id}`);
  return {
    ...resource,
    evidence: evaluateEvidence(resource, catalog),
    searchText: searchText(resource, catalog),
  };
}

function detailMarkup(catalog: Catalog, id: string, query = ""): string {
  return detailHtml(rowOf(catalog, id), catalog, createQuery(query), false)
    .markup;
}

function fixtureUse(overrides: Partial<Use>): Use {
  return {
    status: "verified",
    au: "Fixture A",
    year: 2024,
    jr: "Fixture Journal",
    app: "WB",
    src: "Full text",
    ...overrides,
  };
}

function fixturePatient(
  id: string,
  overrides: Partial<PatientResource> = {},
): PatientResource {
  return {
    type: "patient",
    id,
    name: `Fixture patient resource ${id}`,
    what: "Patient resource fixture",
    species: ["Human"],
    access: "clinician",
    where: "Valley Clinic",
    url: `https://directory.test/${id}`,
    areas: [area],
    ...overrides,
  };
}

function authorCellLine(
  id: string,
  overrides: Partial<Extract<CellLine, { access: "authors" }>> = {},
): CellLine {
  return {
    type: "cell-line",
    id,
    name: `Fixture line ${id}`,
    plain: `Fixture line ${id}`,
    what: "Model fixture",
    species: ["Human"],
    access: "authors",
    where: "Ask the authors",
    areas: [area],
    ...overrides,
  };
}

function tableRowHtml(markup: string, heading: string) {
  const match = markup.match(
    new RegExp(`<tr[^>]*><th scope="row">${heading}</th>.*?</tr>`),
  );
  return match?.[0];
}

test("useRow falls back to DOI links, preserves year when unlinked, omits null year, and surfaces aboutGene", () => {
  const catalog = buildCatalog((data) => {
    data.antibodies.push({
      ...fixtureAntibody("a-use-row"),
      uses: [
        fixtureUse({
          doi: "10.5555/doi-only",
          au: "Doi A",
          year: 2024,
          aboutGene: true,
        }),
        fixtureUse({
          status: "listed",
          au: "Unlinked B",
          year: 2023,
          jr: "Unlinked Journal",
        }),
        fixtureUse({
          status: "unchecked",
          au: "Undated C",
          year: null,
          jr: "Undated Journal",
        }),
        fixtureUse({
          status: "partial",
          url: "https://directory.test/use",
          doi: "10.5555/unused-doi",
          au: "Linked Undated D",
          year: null,
        }),
        fixtureUse({
          pmid: 99001099,
          doi: "10.5555/ignored",
          url: "https://directory.test/ignored",
          au: "Pmid E",
          year: 2022,
        }),
      ],
    });
  }, "TESTG");

  const markup = detailMarkup(catalog, "a-use-row");
  assert.ok(
    markup.includes(
      '<a href="https://doi.org/10.5555/doi-only" target="_blank" rel="noopener">Doi A 2024</a>',
    ),
  );
  assert.equal(markup.split("Studies TESTG directly").length - 1, 1);
  assert.ok(markup.includes("<td>Unlinked B 2023<br><i>Unlinked Journal</i>"));
  assert.ok(markup.includes("<td>Undated C<br><i>Undated Journal</i>"));
  assert.ok(
    markup.includes(
      '<a href="https://directory.test/use" target="_blank" rel="noopener">Linked Undated D</a>',
    ),
  );
  assert.ok(
    markup.includes(
      '<a href="https://pubmed.ncbi.nlm.nih.gov/99001099/" target="_blank" rel="noopener">Pmid E 2022</a>',
    ),
  );
});

test("detailHtml surfaces Paper.milestone with highlighting and omits empty paper contacts", () => {
  const catalog = buildCatalog((data) => {
    data.papers.push(
      {
        ...fixturePaper("p-milestone-yes", 99001010),
        milestone: "First knockout functional study",
      },
      {
        ...fixturePaper("p-milestone-no", 99001011),
        contacts: [],
      },
    );
  });

  assert.ok(
    detailMarkup(catalog, "p-milestone-yes").includes(
      "<dt>Milestone</dt><dd>First knockout functional study</dd>",
    ),
  );
  assert.ok(
    detailMarkup(catalog, "p-milestone-yes", "knockout").includes(
      "<dt>Milestone</dt><dd>First <mark>knockout</mark> functional study</dd>",
    ),
  );

  const without = detailMarkup(catalog, "p-milestone-no");
  assert.ok(!without.includes("<dt>Milestone</dt>"));
  assert.ok(!without.includes("<dt>Corresponding author</dt>"));
});

test("accessHtml renders model notes for all access types and handles cited and uncited author entries", () => {
  const catalog = buildCatalog((data) => {
    const citedPaper = fixturePaper("p-access-ref", 99001030);
    data.papers.push(citedPaper);
    data.cellLines.push(
      {
        ...fixtureCellLine("c-repo-notes", "Repository model"),
        confirm: true,
        caveat: "Repository stock has limited characterization.",
      },
      authorCellLine("c-authors-cited", {
        refs: [citedPaper.pmid],
        caveat: "MTA required.",
      }),
      authorCellLine("c-authors-no-url", {
        where: "Smith lab, Example U",
        refs: [],
        caveat: "Not yet published.",
      }),
      authorCellLine("c-authors-with-url", {
        where: "",
        refs: [],
        url: "https://directory.test/lab",
      }),
    );
    data.organisms.push({
      ...fixtureOrganism("o-vendor-notes", "Vendor organism"),
      access: "vendor",
      url: "https://directory.test/o-vendor-notes",
      confirm: "Confirm background strain before ordering.",
      caveat: "Cryopreserved only.",
    });
  });

  const repo = detailMarkup(catalog, "c-repo-notes");
  assert.ok(
    repo.includes("Model type still to be confirmed from the paper’s methods."),
  );
  assert.ok(repo.includes("Repository stock has limited characterization."));
  assert.ok(repo.includes(">Go to Fixture repository</a>"));

  const vendor = detailMarkup(catalog, "o-vendor-notes");
  assert.ok(vendor.includes("Confirm background strain before ordering."));
  assert.ok(vendor.includes("Cryopreserved only."));

  const citedAuthor = detailMarkup(catalog, "c-authors-cited");
  assert.ok(citedAuthor.includes("Contact the corresponding author of:"));
  assert.ok(citedAuthor.includes("Fixture A 2026"));
  assert.ok(citedAuthor.includes("MTA required."));
  assert.ok(!citedAuthor.includes('<a class="btn"'));

  const uncitedNoUrl = detailMarkup(catalog, "c-authors-no-url");
  assert.ok(!uncitedNoUrl.includes("Contact the corresponding author of:"));
  assert.ok(
    uncitedNoUrl.includes('<span class="how">Smith lab, Example U</span>'),
  );
  assert.ok(uncitedNoUrl.includes("Not yet published."));
  assert.ok(!uncitedNoUrl.includes('<a class="btn"'));

  const uncitedWithUrl = detailMarkup(catalog, "c-authors-with-url");
  assert.ok(
    uncitedWithUrl.includes('<span class="how">Ask the authors</span>'),
  );
  assert.ok(
    uncitedWithUrl.includes(
      '<a class="btn" href="https://directory.test/lab" target="_blank" rel="noopener">Read the source</a>',
    ),
  );
});

test("accessHtml formats patient contacts without fact duplication, plus paper, gap, and empty-where boxes", () => {
  const catalog = buildCatalog((data) => {
    data.papers.push(fixturePaper("p-pmid", 99001031), {
      ...fixturePaper("p-doi", 99001032),
      pmid: null,
      doi: "10.5555/access-doi",
      url: "https://doi.org/10.5555/access-doi",
    });
    data.datasets.push({ ...fixtureDataset("d-empty-where"), where: "" });
    data.patients.push(
      fixturePatient("pt-clinician", {
        access: "clinician",
        where: "Valley Clinic",
        url: "https://directory.test/clinic",
        contacts: [["Clinic Team", "team@directory.test"]],
      }),
      fixturePatient("pt-authors", {
        access: "authors",
        where: "author@directory.test",
        url: "https://directory.test/source-note",
        contacts: [["Dr. Author", "author@directory.test"]],
      }),
      fixturePatient("pt-empty-contacts", {
        access: "clinician",
        where: "Referral Clinic",
        contacts: [],
      }),
    );
    data.gaps.push(
      {
        type: "gap",
        id: "g-with-url",
        name: "Gap with link",
        what: "No mouse line found.",
        species: ["Mouse"],
        areas: [area],
        url: "https://directory.test/empty-search",
      },
      {
        type: "gap",
        id: "g-no-url",
        name: "Gap without link",
        what: "No assay yet.",
        species: ["Human"],
        areas: [area],
      },
    );
  });

  const clinician = detailMarkup(catalog, "pt-clinician");
  assert.ok(
    clinician.includes(
      '<span class="eyebrow">How to reach them</span><span class="how">Ordered by a clinician: Valley Clinic</span>',
    ),
  );
  assert.ok(
    clinician.includes(
      '<a class="btn" href="https://directory.test/clinic" target="_blank" rel="noopener">Go to Valley Clinic</a>',
    ),
  );
  assert.equal(
    clinician.split('data-copy="team@directory.test"').length - 1,
    1,
    "patient contact should appear once (in access box, not duplicated in facts)",
  );
  assert.ok(!clinician.includes("<dt>Contact</dt>"));

  const authorsPatient = detailMarkup(catalog, "pt-authors");
  assert.ok(
    authorsPatient.includes(
      '<span class="how">Ask the authors: author@directory.test</span>',
    ),
  );
  assert.ok(authorsPatient.includes(">Read the source</a>"));

  const emptyPatient = detailMarkup(catalog, "pt-empty-contacts");
  assert.ok(!emptyPatient.includes("How to reach them"));
  assert.ok(!emptyPatient.includes("<dt>Contact</dt>"));
  assert.ok(
    emptyPatient.includes(
      '<span class="how">Ordered by a clinician: Referral Clinic</span>',
    ),
  );
  assert.ok(emptyPatient.includes(">Go to Referral Clinic</a>"));

  assert.ok(detailMarkup(catalog, "p-pmid").includes(">Open on PubMed</a>"));
  const doiPaper = detailMarkup(catalog, "p-doi");
  assert.ok(doiPaper.includes("Not indexed in PubMed. Open it by DOI."));
  assert.ok(doiPaper.includes(">Open by DOI</a>"));

  const emptyWhere = detailMarkup(catalog, "d-empty-where");
  assert.ok(emptyWhere.includes('<span class="how">Open online</span>'));
  assert.ok(emptyWhere.includes(">Go to source</a>"));

  const gapWithUrl = detailMarkup(catalog, "g-with-url");
  assert.ok(
    gapWithUrl.includes('<div class="gapnote"><strong>Open need.</strong>'),
  );
  assert.ok(gapWithUrl.includes(">See the empty search</a>"));
  assert.ok(!detailMarkup(catalog, "g-no-url").includes('<a class="btn"'));
});

test("comparisonHtml counts only eligible uses and separates paper and patient contacts", () => {
  const catalog = buildCatalog((data) => {
    data.antibodies.push(
      {
        ...fixtureAntibody("a-cmp"),
        uses: [
          fixtureUse({ status: "verified", au: "Use A", app: "WB" }),
          fixtureUse({ status: "listed", au: "Use B", app: "IF" }),
          fixtureUse({ status: "excluded", au: "Use C", app: "IP" }),
          fixtureUse({ status: "excluded", au: "Use D", app: "IHC" }),
        ],
      },
      {
        ...fixtureAntibody("a-cmp-one"),
        uses: [
          fixtureUse({ status: "verified", au: "Use E", app: "WB" }),
          fixtureUse({ status: "excluded", au: "Use F", app: "IP" }),
        ],
      },
    );
    data.papers.push(
      {
        ...fixturePaper("p-cmp", 99001020),
        contacts: [["Dr. Paper", "paper@directory.test"]],
      },
      {
        ...fixturePaper("p-cmp-empty", 99001021),
        contacts: [],
      },
    );
    data.patients.push(
      fixturePatient("pt-cmp", {
        contacts: [["Patient Clinic", "clinic@directory.test"]],
      }),
      fixturePatient("pt-cmp-empty", { contacts: [] }),
    );
  });

  const ab = rowOf(catalog, "a-cmp");
  const abOne = rowOf(catalog, "a-cmp-one");
  const paper = rowOf(catalog, "p-cmp");
  const paperEmpty = rowOf(catalog, "p-cmp-empty");
  const patient = rowOf(catalog, "pt-cmp");
  const patientEmpty = rowOf(catalog, "pt-cmp-empty");

  const mixed = comparisonHtml([ab, abOne, paper, patient], catalog).markup;
  const verifiedRow = tableRowHtml(mixed, "Verified in full text");
  assert.ok(verifiedRow?.includes(">1 of 2 eligible uses<"), verifiedRow);
  assert.ok(verifiedRow?.includes(">1 of 1 eligible use<"), verifiedRow);
  assert.ok(!verifiedRow?.includes("1 of 4"), verifiedRow);
  assert.ok(!verifiedRow?.includes("listed"), verifiedRow);

  const corrRow = tableRowHtml(mixed, "Corresponding author");
  assert.ok(corrRow?.includes("Dr. Paper"), corrRow);
  assert.ok(!corrRow?.includes("Patient Clinic"), corrRow);

  const contactRow = tableRowHtml(mixed, "Contact");
  assert.ok(contactRow?.includes("Patient Clinic"), contactRow);
  assert.ok(!contactRow?.includes("Dr. Paper"), contactRow);

  const patientsOnly = comparisonHtml([patient, patientEmpty], catalog).markup;
  assert.equal(tableRowHtml(patientsOnly, "Corresponding author"), undefined);
  const patientsContact = tableRowHtml(patientsOnly, "Contact");
  assert.ok(patientsContact?.includes("Patient Clinic"), patientsContact);
  assert.ok(patientsContact?.includes('<td class="">—</td>'), patientsContact);

  const papersOnly = comparisonHtml([paper, paperEmpty], catalog).markup;
  assert.equal(tableRowHtml(papersOnly, "Contact"), undefined);
  const papersCorr = tableRowHtml(papersOnly, "Corresponding author");
  assert.ok(papersCorr?.includes("Dr. Paper"), papersCorr);
  assert.ok(papersCorr?.includes('<td class="">—</td>'), papersCorr);

  const noContacts = comparisonHtml([paperEmpty, ab], catalog).markup;
  assert.equal(tableRowHtml(noContacts, "Corresponding author"), undefined);
  assert.equal(tableRowHtml(noContacts, "Contact"), undefined);
});
