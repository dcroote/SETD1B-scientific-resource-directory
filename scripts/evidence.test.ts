import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import {
  USE_STATUS,
  eligibleUses,
  evaluateEvidence,
  isEligibleUse,
} from "../src/evidence.ts";
import type { UseStatus } from "../src/types.ts";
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
  fixtureReagent,
  fixtureTool,
  fixtureUse,
} from "./fixtures.ts";

test("isEligibleUse excludes only status 'excluded'", () => {
  for (const status of Object.keys(USE_STATUS) as UseStatus[]) {
    assert.equal(
      isEligibleUse(fixtureUse({ status })),
      status !== "excluded",
      status,
    );
  }
});

test("eligibleUses returns only non-excluded uses and [] when a resource has no uses", () => {
  const catalog = catalogOf({
    antibodies: [
      fixtureAntibody("a-fixture-uses", {
        uses: [
          fixtureUse({ status: "verified" }),
          fixtureUse({ status: "excluded", note: "Not this reagent" }),
          fixtureUse({ status: "listed" }),
        ],
      }),
      fixtureAntibody("a-fixture-no-uses"),
    ],
    papers: [fixturePaper("p-fixture-no-uses")],
  });

  assert.deepEqual(
    eligibleUses(entryById(catalog, "a-fixture-uses")).map((u) => u.status),
    ["verified", "listed"],
  );
  assert.deepEqual(eligibleUses(entryById(catalog, "a-fixture-no-uses")), []);
  assert.deepEqual(eligibleUses(entryById(catalog, "p-fixture-no-uses")), []);
});

test("evaluateEvidence returns null for non-evidenced resource types", () => {
  for (const entry of [
    fixturePaper("p-1"),
    fixtureDataset("d-1"),
    fixtureTool("t-1"),
    fixturePatient("pt-1"),
    fixtureGap("g-1"),
  ]) {
    assert.equal(evaluateEvidence(entry, "TESTG", 5), null, entry.type);
  }
});

test("evaluateEvidence scores levels 3, 2, 1, and 0 and sorts uses by status rank", () => {
  const ko = evaluateEvidence(
    fixtureAntibody("a-ko", {
      uses: [
        fixtureUse({ status: "excluded", note: "Wrong catalog" }),
        fixtureUse({ status: "listed" }),
        fixtureUse({ status: "verified", ko: true, lab: "Lab A" }),
      ],
    }),
    "TESTG",
    10,
  );
  assert.ok(ko);
  assert.equal(ko.score, 3);
  assert.equal(ko.label, "Strongly validated");
  assert.ok(ko.explanation.includes("loss of TESTG"));
  assert.equal(ko.verifiedCount, 1);
  assert.equal(ko.eligibleCount, 2);
  assert.deepEqual(
    ko.uses.map((u) => u.status),
    ["verified", "listed", "excluded"],
  );

  const twoLabs = evaluateEvidence(
    fixtureReagent("rg-two-labs", {
      uses: [
        fixtureUse({ status: "verified", lab: "Lab A" }),
        fixtureUse({ status: "verified", lab: "Lab A" }),
        fixtureUse({ status: "verified", lab: "Lab B" }),
      ],
    }),
    "TESTG",
    10,
  );
  assert.ok(twoLabs);
  assert.equal(twoLabs.score, 3);
  assert.equal(twoLabs.label, "Verified use by 2 labs");
  assert.deepEqual(twoLabs.labs, ["Lab A", "Lab B"]);
  assert.deepEqual(twoLabs.applications, []);

  const oneVerified = evaluateEvidence(
    fixtureCellLine("c-verified", {
      uses: [fixtureUse({ status: "verified", lab: "Lab A" })],
    }),
    "TESTG",
    10,
  );
  assert.ok(oneVerified);
  assert.equal(oneVerified.score, 2);
  assert.equal(oneVerified.label, "1 verified use");

  const abstractOnly = evaluateEvidence(
    fixtureOrganism("o-abstract", {
      uses: [fixtureUse({ status: "abstract" })],
    }),
    "TESTG",
    10,
  );
  assert.ok(abstractOnly);
  assert.equal(abstractOnly.score, 1);
  assert.equal(abstractOnly.label, "Abstract only");

  const reportedOnly = evaluateEvidence(
    fixtureAntibody("a-reported", {
      uses: [
        fixtureUse({ status: "abstract" }),
        fixtureUse({ status: "partial" }),
      ],
    }),
    "TESTG",
    10,
  );
  assert.ok(reportedOnly);
  assert.equal(reportedOnly.score, 1);
  assert.equal(reportedOnly.label, "Reported only");
});

test("score-0 evidence wording stays neutral across access types without claiming a vendor citation search", () => {
  const catalog = catalogOf(
    {
      papers: [
        fixturePaper("p-full-1", { fulltext: "full" }),
        fixturePaper("p-full-2", { fulltext: "full" }),
        fixturePaper("p-partial", { fulltext: "partial" }),
      ],
      antibodies: [fixtureAntibody("a-score0-vendor")],
      organisms: [fixtureOrganism("o-score0-repo")],
      cellLines: [
        fixtureCellLine("c-score0-authors", { access: "authors" }),
        fixtureCellLine("c-score0-excluded", {
          uses: [fixtureUse({ status: "excluded" })],
        }),
      ],
      reagents: [
        fixtureReagent("rg-score0-vendor"),
        fixtureReagent("rg-score0-open", { access: "open" }),
        fixtureReagent("rg-score0-clinician", { access: "clinician" }),
      ],
    },
    { site: { ...content.site, gene: "TESTG" } },
  );

  const expected =
    "No published use in the 2 full-text TESTG papers is listed yet.";
  for (const id of [
    "a-score0-vendor",
    "rg-score0-vendor",
    "o-score0-repo",
    "c-score0-authors",
    "c-score0-excluded",
    "rg-score0-open",
    "rg-score0-clinician",
  ]) {
    const { evidence } = entryById(catalog, id);
    assert.ok(evidence, id);
    assert.equal(evidence.score, 0, id);
    assert.equal(evidence.explanation, expected, id);
  }
});

test("evaluateEvidence classifies antibody applications into published, reported, vendor, and none", () => {
  const evidence = evaluateEvidence(
    fixtureAntibody("a-apps", {
      apps: "IHC IP IF",
      uses: [
        fixtureUse({ status: "verified", app: "WB ChIP-seq" }),
        fixtureUse({ status: "verified", app: "WB" }),
        fixtureUse({ status: "listed", app: "IF" }),
        fixtureUse({ status: "excluded", app: "IP" }),
      ],
    }),
    "TESTG",
    3,
  );
  assert.ok(evidence);
  assert.deepEqual(evidence.applications, [
    { app: "WB", level: "published", count: 2 },
    { app: "IHC", level: "vendor" },
    { app: "IF", level: "reported" },
    { app: "IP", level: "vendor" },
    { app: "ChIP", level: "published", count: 1 },
    { app: "ELISA", level: "none" },
  ]);
});
