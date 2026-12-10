import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import type { Catalog } from "../src/catalog.ts";
import { comparisonHtml } from "../src/comparison.ts";
import { detailHtml } from "../src/details.ts";
import { Html } from "../src/html.ts";
import { createQuery } from "../src/search.ts";
import {
  catalogOf,
  entryById,
  fixtureAntibody,
  fixtureCellLine,
  fixtureDataset,
  fixtureGap,
  fixtureOrganism,
  fixturePaper,
  fixturePatient,
  fixturePublication,
  fixtureUse,
} from "./fixtures.ts";

function detailMarkup(catalog: Catalog, id: string, query = ""): string {
  return detailHtml(entryById(catalog, id), catalog, createQuery(query), false)
    .markup;
}

function tableRowHtml(markup: string, heading: string): string | undefined {
  const marker = `<th scope="row">${heading}</th>`;
  const idx = markup.indexOf(marker);
  if (idx === -1) return undefined;
  const start = markup.lastIndexOf("<tr", idx);
  const end = markup.indexOf("</tr>", idx);
  return start === -1 || end === -1 ? undefined : markup.slice(start, end + 5);
}

test("useRow falls back to DOI links, preserves year when unlinked, omits missing year, and surfaces aboutGene", () => {
  const catalog = catalogOf(
    {
      antibodies: [
        fixtureAntibody("a-use-row", {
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
              year: undefined,
              status: "unchecked",
              au: "Undated C",
              jr: "Undated Journal",
            }),
            fixtureUse({
              year: undefined,
              status: "partial",
              url: "https://directory.test/use",
              doi: "10.5555/unused-doi",
              au: "Linked Undated D",
            }),
            fixtureUse({
              pmid: 99001099,
              doi: "10.5555/ignored",
              url: "https://directory.test/ignored",
              au: "Pmid E",
              year: 2022,
            }),
          ],
        }),
      ],
    },
    { site: { ...content.site, gene: "TESTG" } },
  );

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
  const catalog = catalogOf({
    papers: [
      fixturePaper("p-milestone-yes", {
        milestone: "First knockout functional study",
      }),
      fixturePaper("p-milestone-no", { contacts: [] }),
    ],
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
  const citedPaper = fixturePaper("p-access-ref", { pmid: 99001030 });
  const catalog = catalogOf({
    papers: [citedPaper],
    cellLines: [
      fixtureCellLine("c-repo-notes", {
        name: "Repository model",
        confirm: "Confirm passage number before ordering.",
        caveat: "Repository stock has limited characterization.",
      }),
      fixtureCellLine("c-authors-cited", {
        access: "authors",
        where: "Ask the authors",
        refs: [citedPaper.pmid],
        caveat: "MTA required.",
      }),
      fixtureCellLine("c-authors-no-url", {
        access: "authors",
        where: "Smith lab, Example U",
        refs: [],
        caveat: "Not yet published.",
      }),
      fixtureCellLine("c-authors-with-url", {
        access: "authors",
        where: "",
        refs: [],
        url: "https://directory.test/lab",
      }),
    ],
    organisms: [
      fixtureOrganism("o-vendor-notes", {
        name: "Vendor organism",
        access: "vendor",
        confirm: "Confirm background strain before ordering.",
        caveat: "Cryopreserved only.",
      }),
    ],
  });

  const repo = detailMarkup(catalog, "c-repo-notes");
  assert.ok(repo.includes("Confirm passage number before ordering."));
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
  const catalog = catalogOf({
    papers: [
      fixturePaper("p-pmid", { pmid: 99001031 }),
      fixturePaper("p-doi", {
        pmid: undefined,
        doi: "10.5555/access-doi",
        url: "https://doi.org/10.5555/access-doi",
      }),
    ],
    datasets: [fixtureDataset("d-empty-where", { where: "" })],
    patients: [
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
    ],
    gaps: [
      fixtureGap("g-with-url", {
        name: "Gap with link",
        what: "No mouse line found.",
        species: ["Mouse"],
        url: "https://directory.test/empty-search",
      }),
      fixtureGap("g-no-url", {
        name: "Gap without link",
        what: "No assay yet.",
      }),
    ],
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
  const catalog = catalogOf({
    antibodies: [
      fixtureAntibody("a-cmp", {
        uses: [
          fixtureUse({ status: "verified", au: "Use A", app: "WB" }),
          fixtureUse({ status: "listed", au: "Use B", app: "IF" }),
          fixtureUse({ status: "excluded", au: "Use C", app: "IP" }),
          fixtureUse({ status: "excluded", au: "Use D", app: "IHC" }),
        ],
      }),
      fixtureAntibody("a-cmp-one", {
        uses: [
          fixtureUse({ status: "verified", au: "Use E", app: "WB" }),
          fixtureUse({ status: "excluded", au: "Use F", app: "IP" }),
        ],
      }),
    ],
    papers: [
      fixturePaper("p-cmp", {
        contacts: [["Dr. Paper", "paper@directory.test"]],
      }),
      fixturePaper("p-cmp-empty", { contacts: [] }),
    ],
    patients: [
      fixturePatient("pt-cmp", {
        contacts: [["Patient Clinic", "clinic@directory.test"]],
      }),
      fixturePatient("pt-cmp-empty", { contacts: [] }),
    ],
  });

  const ab = entryById(catalog, "a-cmp");
  const abOne = entryById(catalog, "a-cmp-one");
  const paper = entryById(catalog, "p-cmp");
  const paperEmpty = entryById(catalog, "p-cmp-empty");
  const patient = entryById(catalog, "pt-cmp");
  const patientEmpty = entryById(catalog, "pt-cmp-empty");

  const mixed = comparisonHtml([ab, abOne, paper, patient], catalog).markup;
  const verifiedRow = tableRowHtml(mixed, "Verified in full text");
  assert.ok(verifiedRow?.includes(">1 of 2 eligible uses<"), verifiedRow);
  assert.ok(verifiedRow?.includes(">1 of 1 eligible use<"), verifiedRow);
  assert.ok(!verifiedRow?.includes("1 of 4"), verifiedRow);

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
  assert.ok(patientsContact?.includes("<td>—</td>"), patientsContact);

  const papersOnly = comparisonHtml([paper, paperEmpty], catalog).markup;
  assert.equal(tableRowHtml(papersOnly, "Contact"), undefined);
  const papersCorr = tableRowHtml(papersOnly, "Corresponding author");
  assert.ok(papersCorr?.includes("Dr. Paper"), papersCorr);
  assert.ok(papersCorr?.includes("<td>—</td>"), papersCorr);

  const noContacts = comparisonHtml([paperEmpty, ab], catalog).markup;
  assert.equal(tableRowHtml(noContacts, "Corresponding author"), undefined);
  assert.equal(tableRowHtml(noContacts, "Contact"), undefined);
});

test("detailHtml highlights model descriptions, omits Senior authors for authorless stubs, and falls back to paper au", () => {
  const catalog = catalogOf({
    citationStubs: [
      fixturePublication({
        pmid: 99001050,
        au: "Consortium X",
        authors: [],
      }),
    ],
    cellLines: [
      fixtureCellLine("c-authorless-ref", {
        name: "Authorless ref line",
        what: "Cortical luminary organoid",
        refs: [99001050],
      }),
    ],
    papers: [
      fixturePaper("p-fallback-au", {
        au: "Luminary Group",
        authors: [],
      }),
    ],
  });

  const model = detailMarkup(catalog, "c-authorless-ref", "luminary");
  assert.ok(!model.includes("<dt>Senior authors</dt>"), model);
  assert.ok(
    model.includes(
      "<dt>What it is</dt><dd>Cortical <mark>luminary</mark> organoid</dd>",
    ),
    model,
  );

  const paper = detailMarkup(catalog, "p-fallback-au", "luminary");
  assert.ok(
    paper.includes("<dt>Authors</dt><dd><mark>Luminary</mark> Group</dd>"),
    paper,
  );
});

test("detailHtml avoids doubled access text and renders antibody vendor notes", () => {
  const catalog = catalogOf({
    patients: [
      fixturePatient("pt-authors-same", {
        access: "authors",
        where: "Ask the authors",
        contacts: [["Dr. Same", "same@directory.test"]],
      }),
    ],
    antibodies: [
      fixtureAntibody("a-ev-notes", {
        vendorCites: 12,
        usesNote: "Checked in two cohorts.",
        apps: "WB",
      }),
    ],
  });

  const patient = detailMarkup(catalog, "pt-authors-same");
  assert.ok(
    patient.includes('<span class="how">Ask the authors</span>'),
    patient,
  );
  assert.ok(!patient.includes("Ask the authors: Ask the authors"), patient);

  const antibody = detailMarkup(catalog, "a-ev-notes");
  assert.ok(
    antibody.includes(
      '<p class="src">Vendor lists <strong>12</strong> publications</p>',
    ),
    antibody,
  );
  assert.ok(
    antibody.includes('<p class="src">Checked in two cohorts.</p>'),
    antibody,
  );
  assert.ok(
    antibody.includes(
      '<div class="vclaim"><strong>Vendor-reported, not independently checked.</strong> Tested applications: WB.</div>',
    ),
    antibody,
  );
});

test("comparisonHtml renders Described in, unified What it is, and PMID/DOI rows without empty classes", () => {
  const pmidPaper = fixturePaper("p-cmp-pmid", { pmid: 99001060 });
  const catalog = catalogOf({
    papers: [
      pmidPaper,
      fixturePaper("p-cmp-doi", {
        pmid: undefined,
        doi: "10.5555/cmp-doi-only",
        url: "https://doi.org/10.5555/cmp-doi-only",
      }),
    ],
    datasets: [
      fixtureDataset("d-cmp-cited", {
        what: "Bulk RNA-seq counts",
        refs: [pmidPaper.pmid],
      }),
      fixtureDataset("d-cmp-other", { what: "Proteomics matrix" }),
    ],
    cellLines: [
      fixtureCellLine("c-cmp-model", {
        name: "Comparison model",
        what: "Knockout iPSC line",
      }),
    ],
  });

  const datasets = comparisonHtml(
    [entryById(catalog, "d-cmp-cited"), entryById(catalog, "d-cmp-other")],
    catalog,
  ).markup;
  assert.ok(tableRowHtml(datasets, "Described in")?.includes("Fixture 2026"));
  assert.ok(!datasets.includes("Vendor-listed"), datasets);
  assert.ok(!datasets.includes('class=""'), datasets);

  const modelAndDataset = comparisonHtml(
    [entryById(catalog, "c-cmp-model"), entryById(catalog, "d-cmp-cited")],
    catalog,
  ).markup;
  const whatRow = tableRowHtml(modelAndDataset, "What it is");
  assert.ok(whatRow?.includes("Knockout iPSC line"), whatRow);
  assert.ok(whatRow?.includes("Bulk RNA-seq counts"), whatRow);

  const papers = comparisonHtml(
    [entryById(catalog, "p-cmp-pmid"), entryById(catalog, "p-cmp-doi")],
    catalog,
  ).markup;
  const idRow = tableRowHtml(papers, "PMID / DOI");
  assert.ok(idRow?.includes("PMID 99001060"), idRow);
  assert.ok(idRow?.includes("DOI 10.5555/cmp-doi-only"), idRow);
});

test("comparisonHtml links antibody RRIDs and shows application guidance when an antibody is compared", () => {
  const catalog = catalogOf({
    datasets: [fixtureDataset("d-cmp-other")],
    antibodies: [fixtureAntibody("a-cmp-rrid", { rrid: "AB_1234567" })],
  });

  const withAntibody = comparisonHtml(
    [entryById(catalog, "a-cmp-rrid"), entryById(catalog, "d-cmp-other")],
    catalog,
  ).markup;
  assert.ok(withAntibody.includes("Vendor-listed"), withAntibody);
  const rridRow = tableRowHtml(withAntibody, "RRID");
  assert.ok(
    rridRow?.includes(
      '<a class="mono" href="https://www.antibodyregistry.org/AB_1234567" target="_blank" rel="noopener">RRID:AB_1234567</a>',
    ),
    rridRow,
  );
});

test("detailHtml and comparisonHtml auto-escape URLs, area labels, lang, alias, and host", () => {
  const taxonomy = {
    ...content.taxonomy,
    areas: content.taxonomy.areas.map((a, i) =>
      i === 0 ? { ...a, short: "R&D <area>" } : a,
    ),
  };
  const catalog = catalogOf(
    {
      papers: [
        fixturePaper("p-fixture-esc", {
          url: "https://directory.test/paper?a=1&b=2",
          lang: "French & <German>",
          alias: "OLD&<ALIAS>",
        }),
      ],
      antibodies: [
        fixtureAntibody("a-fixture-esc", {
          url: "https://directory.test/antibody?x=1&y=2",
          host: "Rabbit & <goat>",
        }),
      ],
    },
    { taxonomy },
  );
  const paper = entryById(catalog, "p-fixture-esc");
  const antibody = entryById(catalog, "a-fixture-esc");

  const detail = detailHtml(paper, catalog, createQuery(""), false);
  assert.ok(detail instanceof Html);
  assert.ok(
    detail.markup.includes('href="https://directory.test/paper?a=1&amp;b=2"'),
  );
  assert.ok(detail.markup.includes("R&amp;D &lt;area&gt;"));
  assert.ok(detail.markup.includes("French &amp; &lt;German&gt;"));
  assert.ok(detail.markup.includes("OLD&amp;&lt;ALIAS&gt;"));
  assert.ok(!detail.markup.includes("<area>"));
  assert.ok(!detail.markup.includes("<German>"));
  assert.ok(!detail.markup.includes("<ALIAS>"));

  const comparison = comparisonHtml([paper, antibody], catalog);
  assert.ok(comparison instanceof Html);
  assert.ok(
    comparison.markup.includes(
      'href="https://directory.test/paper?a=1&amp;b=2"',
    ),
  );
  assert.ok(
    comparison.markup.includes(
      'href="https://directory.test/antibody?x=1&amp;y=2"',
    ),
  );
  assert.ok(comparison.markup.includes("R&amp;D &lt;area&gt;"));
  assert.ok(comparison.markup.includes("Rabbit &amp; &lt;goat&gt;"));
  assert.ok(!comparison.markup.includes("<area>"));
  assert.ok(!comparison.markup.includes("<goat>"));
  assert.equal(tableRowHtml(comparison.markup, "Institution"), undefined);
  assert.ok(
    tableRowHtml(comparison.markup, "PMID / DOI")?.includes("<td>—</td>"),
  );
});
