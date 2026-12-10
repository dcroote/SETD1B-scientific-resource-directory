import assert from "node:assert/strict";
import { test } from "node:test";
import { element } from "../src/dom.ts";
import { STATE_KEY } from "../src/storage.ts";
import {
  ariaSort,
  facetOption,
  openFixtureDirectory,
  rowIds,
} from "./dom-harness.ts";
import {
  fixtureAntibody,
  fixtureDataset,
  fixturePaper,
  fixturePatient,
  fixtureReagent,
  fixtureUse,
} from "./fixtures.ts";

test("facet checkboxes omit id/for attributes and preserve focus when toggled", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    datasets: [
      fixtureDataset("d-human", { species: ["Human"] }),
      fixtureDataset("d-worm", { species: ["C. elegans"] }),
    ],
  });
  const checkbox = facetOption(document, "sp", "C. elegans");
  const label = checkbox.closest("label");
  assert.ok(label);
  assert.equal(checkbox.getAttribute("id"), null);
  assert.equal(label.getAttribute("for"), null);

  checkbox.click();
  const active = document.activeElement;
  assert.ok(active instanceof window.HTMLInputElement);
  assert.equal(active.dataset.key, "sp");
  assert.equal(active.value, "C. elegans");
  assert.equal(active.checked, true);
});

test("active filter chips cover non-area facets, update Filters count, and manage focus on removal", (t) => {
  const { document } = openFixtureDirectory(t, {
    antibodies: [
      fixtureAntibody("a-human", { react: "Human" }),
      fixtureAntibody("a-mouse", { react: "Mouse" }),
    ],
    reagents: [
      fixtureReagent("rg-human", { species: ["Human"] }),
      fixtureReagent("rg-mouse", { species: ["Mouse"] }),
    ],
  });

  element(document, "#tab-reagents").click();
  facetOption(document, "sp", "Human").click();
  facetOption(document, "rtype", "antibody").click();

  assert.equal(element(document, "#facet-toggle").textContent, "Filters (2)");
  const chips = () =>
    Array.from(document.querySelectorAll<HTMLButtonElement>("#achips .achip"));
  assert.deepEqual(
    chips().map((c) => [c.dataset.k, c.dataset.v]),
    [
      ["rtype", "antibody"],
      ["sp", "Human"],
    ],
  );

  chips()[0]?.click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters (1)");
  assert.equal(chips().length, 1);
  assert.equal(document.activeElement, chips()[0]);

  chips()[0]?.click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters");
  assert.equal(chips().length, 0);
  assert.equal(document.activeElement, element(document, "#count"));

  facetOption(document, "sp", "Mouse").click();
  element(document, "#clear").click();
  assert.equal(element(document, "#facet-toggle").textContent, "Filters");
  assert.equal(document.activeElement, element(document, "#count"));
});

test("mobile sort renders options dynamically, sorts the table, and clears stale selection on unmatched desktop sort", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    papers: [
      fixturePaper("p-mouse", { species: ["Mouse"], year: 2020 }),
      fixturePaper("p-human", { species: ["Human"], year: 2024 }),
    ],
    antibodies: [
      fixtureAntibody("a-strong", {
        react: "Human",
        year: 2021,
        uses: [fixtureUse({ status: "verified", ko: true, year: 2025 })],
      }),
      fixtureAntibody("a-weak", { react: "Mouse", year: 2023 }),
    ],
  });

  const msort = element(document, "#msort", "select");
  const optionValues = () => Array.from(msort.options, (o) => o.value);

  assert.ok(optionValues().includes("evidence:desc"));
  assert.ok(optionValues().includes("species:asc"));
  assert.equal(msort.value, "year:desc");

  element(document, "#tab-paper").click();
  assert.ok(!optionValues().includes("evidence:desc"));
  assert.ok(optionValues().includes("species:asc"));

  // Empty tab must not switch sort to evidence:desc.
  element(document, "#tab-gap").click();
  assert.equal(ariaSort(document, "year"), "descending");
  assert.ok(!optionValues().includes("evidence:desc"));
  assert.ok(!optionValues().includes("species:asc"));

  element(document, "#tab-all").click();
  element(document, 'th[data-sort="evidence"] button', "button").click();
  assert.equal(ariaSort(document, "evidence"), "descending");
  assert.equal(msort.value, "evidence:desc");
  assert.deepEqual(rowIds(document).slice(0, 2), ["a-strong", "a-weak"]);

  msort.value = "year:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(ariaSort(document, "year"), "ascending");
  assert.equal(rowIds(document)[0], "p-mouse");
  assert.equal(
    window.localStorage.getItem(STATE_KEY),
    JSON.stringify({ sort: { key: "year", dir: "asc" } }),
  );

  // Unmatched desktop sort (species:desc) clears the mobile menu rather than showing a stale option.
  const speciesBtn = element(
    document,
    'th[data-sort="species"] button',
    "button",
  );
  speciesBtn.click();
  assert.equal(msort.value, "species:asc");
  speciesBtn.click();
  assert.equal(ariaSort(document, "species"), "descending");
  assert.equal(msort.value, "");
  assert.equal(msort.selectedIndex, -1);

  msort.value = "year:desc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(msort.value, "year:desc");
  assert.equal(rowIds(document)[0], "p-human");
});

test("switching to a tab that hides the active sort column falls back to year:desc for both table and menu", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    papers: [
      fixturePaper("p-mouse", { species: ["Mouse"], year: 2024 }),
      fixturePaper("p-human", { species: ["Human"], year: 2020 }),
    ],
    patients: [
      fixturePatient("pt-older", { species: ["Human"], year: 2021 }),
      fixturePatient("pt-newer", { species: ["Human"], year: 2025 }),
    ],
    antibodies: [
      fixtureAntibody("a-human", { react: "Human", year: 2022 }),
      fixtureAntibody("a-mouse", { react: "Mouse", year: 2023 }),
    ],
  });

  const msort = element(document, "#msort", "select");

  // Select species:asc via mobile sort on All, then switch to Patients (hides Species).
  msort.value = "species:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(ariaSort(document, "species"), "ascending");
  assert.equal(msort.value, "species:asc");

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "species"), "none");
  assert.deepEqual(rowIds(document), ["pt-newer", "pt-older"]);

  // Switching back to All uses the fallback year:desc rather than a stale species sort.
  element(document, "#tab-all").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(rowIds(document)[0], "pt-newer");

  // Clicking Year once on Patients after fallback toggles immediately to year:asc.
  msort.value = "species:asc";
  msort.dispatchEvent(new window.Event("change", { bubbles: true }));
  element(document, "#tab-patient").click();
  element(document, 'th[data-sort="year"] button', "button").click();
  assert.equal(ariaSort(document, "year"), "ascending");
  assert.equal(msort.value, "year:asc");
  assert.deepEqual(rowIds(document), ["pt-older", "pt-newer"]);

  // Desktop-only species:desc stays active where Species is visible (All, Papers),
  // but falls back to year:desc on Patients where Species is hidden.
  element(document, "#tab-all").click();
  const speciesBtn = element(
    document,
    'th[data-sort="species"] button',
    "button",
  );
  speciesBtn.click();
  speciesBtn.click();
  assert.equal(ariaSort(document, "species"), "descending");
  assert.equal(msort.value, "");

  element(document, "#tab-paper").click();
  assert.equal(ariaSort(document, "species"), "descending");
  assert.equal(msort.value, "");
  assert.deepEqual(rowIds(document), ["p-mouse", "p-human"]);

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "species"), "none");
  assert.deepEqual(rowIds(document), ["pt-newer", "pt-older"]);

  // Evidence sort (including desktop-only evidence:asc) also falls back when switching off to a tab hiding Evidence.
  element(document, "#tab-all").click();
  const evidenceBtn = element(
    document,
    'th[data-sort="evidence"] button',
    "button",
  );
  evidenceBtn.click();
  evidenceBtn.click();
  assert.equal(ariaSort(document, "evidence"), "ascending");
  assert.equal(msort.value, "");

  element(document, "#tab-patient").click();
  assert.equal(msort.value, "year:desc");
  assert.equal(ariaSort(document, "year"), "descending");
  assert.equal(ariaSort(document, "evidence"), "none");
});

test("restoring a saved sort whose column is hidden on the initial tab falls back to year:desc", (t) => {
  // Missing species on one row hides the Species column on All; species:asc would put pt-human first.
  const hiddenSpecies = openFixtureDirectory(
    t,
    {
      patients: [
        fixturePatient("pt-human", { species: ["Human"], year: 2020 }),
        fixturePatient("pt-none", { species: [], year: 2024 }),
      ],
    },
    { sort: { key: "species", dir: "asc" } },
  ).document;
  assert.equal(element(hiddenSpecies, "#msort", "select").value, "year:desc");
  assert.equal(ariaSort(hiddenSpecies, "year"), "descending");
  assert.equal(ariaSort(hiddenSpecies, "species"), "none");
  assert.deepEqual(rowIds(hiddenSpecies), ["pt-none", "pt-human"]);

  const hiddenEvidence = openFixtureDirectory(
    t,
    {
      papers: [
        fixturePaper("p-old", { species: ["Mouse"], year: 2020 }),
        fixturePaper("p-new", { species: ["Human"], year: 2024 }),
      ],
    },
    { sort: { key: "evidence", dir: "asc" } },
  ).document;
  assert.equal(element(hiddenEvidence, "#msort", "select").value, "year:desc");
  assert.equal(ariaSort(hiddenEvidence, "year"), "descending");
  assert.equal(ariaSort(hiddenEvidence, "evidence"), "none");
  assert.deepEqual(rowIds(hiddenEvidence), ["p-new", "p-old"]);

  const visibleSpecies = openFixtureDirectory(
    t,
    {
      papers: [
        fixturePaper("p-mouse", { species: ["Mouse"], year: 2024 }),
        fixturePaper("p-human", { species: ["Human"], year: 2020 }),
      ],
    },
    { sort: { key: "species", dir: "asc" } },
  ).document;
  assert.equal(
    element(visibleSpecies, "#msort", "select").value,
    "species:asc",
  );
  assert.equal(ariaSort(visibleSpecies, "species"), "ascending");
  assert.deepEqual(rowIds(visibleSpecies), ["p-human", "p-mouse"]);
});

test("drawer compare toggle updates in place, tray removal manages focus, and clearing hash closes drawer", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    datasets: [
      fixtureDataset("d-one", { species: ["Human"] }),
      fixtureDataset("d-two", { species: ["Mouse"] }),
    ],
  });

  const drawer = element(document, "#drawer", "dialog");
  element(document, '#rows [data-open="d-one"]', "button").click();
  assert.equal(drawer.open, true);
  const toggleBtn = element(document, "#d-body [data-pick-toggle]", "button");
  assert.equal(toggleBtn.textContent, "Add to comparison");
  toggleBtn.click();
  assert.equal(
    element(document, "#d-body [data-pick-toggle]", "button"),
    toggleBtn,
    "updates button in place without rebuilding #d-body",
  );
  assert.equal(toggleBtn.textContent, "Remove from comparison");
  assert.equal(document.activeElement, toggleBtn);

  toggleBtn.click();
  assert.equal(toggleBtn.textContent, "Add to comparison");
  assert.equal(document.activeElement, toggleBtn);
  toggleBtn.click();

  // Toggling pick rebuilt #rows (detaching the original trigger); closing restores focus to the fresh row button.
  window.history.replaceState(null, "", window.location.pathname);
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
  assert.equal(drawer.open, false);
  assert.equal(
    document.activeElement,
    element(document, '#rows [data-open="d-one"]', "button"),
  );

  window.history.replaceState(null, "", "#unknown-id");
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
  assert.equal(drawer.open, false);

  element(document, '#rows [data-pick="d-two"]', "input").click();
  const unpickButtons = () =>
    Array.from(
      document.querySelectorAll<HTMLButtonElement>("#picks [data-unpick]"),
    );
  assert.equal(unpickButtons().length, 2);

  unpickButtons()[0]?.click();
  assert.equal(unpickButtons().length, 1);
  assert.equal(document.activeElement, unpickButtons()[0]);

  unpickButtons()[0]?.click();
  assert.equal(element(document, "#tray").hidden, true);
  assert.equal(document.activeElement, element(document, "#count"));

  element(document, '#rows [data-pick="d-one"]', "input").click();
  element(document, "#tray-clear").click();
  assert.equal(element(document, "#tray").hidden, true);
  assert.equal(document.activeElement, element(document, "#count"));
});

test("native dialog drawer handles related reopen, backdrop clicks without closing on drag-select, unknown hash close, and mobile sheet close", (t) => {
  const sharedPaper = fixturePaper("p-dialog-shared", {
    contacts: [["Dr. Copy", "copy@directory.test"]],
  });
  const { document, window } = openFixtureDirectory(
    t,
    {
      papers: [sharedPaper],
      datasets: [
        fixtureDataset("d-one", {
          species: ["Human"],
          refs: [sharedPaper.pmid],
        }),
        fixtureDataset("d-two", {
          species: ["Mouse"],
          refs: [sharedPaper.pmid],
        }),
      ],
    },
    { narrow: true },
  );

  const drawer = element(document, "#drawer", "dialog");
  const drawerBody = element(document, "#d-body");
  element(document, '#rows [data-open="d-one"]', "button").click();
  assert.equal(drawer.open, true);
  assert.equal(window.location.hash, "#d-one");

  // Re-opening a related resource while #drawer is already open must not throw InvalidStateError.
  element(document, '#d-body .related [data-open="d-two"]', "button").click();
  assert.equal(drawer.open, true);
  assert.equal(window.location.hash, "#d-two");
  assert.equal(
    element(document, "#d-title").textContent,
    "Fixture dataset d-two",
  );

  // Hash navigating to an unknown id closes an already-open drawer.
  window.history.replaceState(null, "", "#unknown-id");
  window.dispatchEvent(new window.HashChangeEvent("hashchange"));
  assert.equal(drawer.open, false);

  // Opening paper and clicking copy without navigator.clipboard falls back to selecting .email.
  element(document, '#rows [data-open="p-dialog-shared"]', "button").click();
  assert.equal(drawer.open, true);
  const copyBtn = element(
    document,
    '#d-body [data-copy="copy@directory.test"]',
  );
  copyBtn.click();
  assert.equal(window.getSelection()?.toString(), "copy@directory.test");

  // Drag-selecting text from inside .d-body out onto the <dialog> backdrop must not close #drawer.
  drawerBody.dispatchEvent(
    new window.MouseEvent("pointerdown", { bubbles: true }),
  );
  drawer.dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, detail: 1 }),
  );
  assert.equal(drawer.open, true);

  // Clicking the <dialog> backdrop directly closes #drawer and clears the hash it owns.
  drawer.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true }));
  drawer.dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, detail: 1 }),
  );
  assert.equal(drawer.open, false);
  assert.equal(window.location.hash, "");

  // Narrow viewport mobile sheet opens as a modal <dialog> and closes on backdrop click.
  const sheet = element(document, "#sheet", "dialog");
  element(document, "#facet-toggle", "button").click();
  assert.equal(sheet.open, true);
  sheet.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true }));
  sheet.dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, detail: 1 }),
  );
  assert.equal(sheet.open, false);
});

test("lazy sort persistence only writes storage when sort changes", (t) => {
  const { document, window } = openFixtureDirectory(t, {
    datasets: [
      fixtureDataset("d-persist-human", { species: ["Human"] }),
      fixtureDataset("d-persist-mouse", { species: ["Mouse"] }),
    ],
  });
  assert.equal(window.localStorage.getItem(STATE_KEY), null);
  facetOption(document, "sp", "Human").click();
  assert.equal(
    window.localStorage.getItem(STATE_KEY),
    null,
    "filter clicks do not rewrite sort storage",
  );
  element(document, 'th[data-sort="az"] button', "button").click();
  assert.equal(
    window.localStorage.getItem(STATE_KEY),
    JSON.stringify({ sort: { key: "az", dir: "asc" } }),
  );
});

test("copy button uses navigator.clipboard and falls back when clipboard access throws synchronously", async (t) => {
  const { document, window } = openFixtureDirectory(t, {
    papers: [
      fixturePaper("p-clip", {
        contacts: [["Dr. Clip", "clip@directory.test"]],
      }),
    ],
  });
  const copied: string[] = [];
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });

  element(document, '#rows [data-open="p-clip"]', "button").click();
  const copyBtn = element(
    document,
    '#d-body [data-copy="clip@directory.test"]',
    "button",
  );
  copyBtn.click();
  copyBtn.click();
  await Promise.resolve();
  assert.deepEqual(copied, ["clip@directory.test", "clip@directory.test"]);
  assert.equal(copyBtn.textContent, "Copied");

  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    get() {
      throw new Error("denied");
    },
  });
  copyBtn.click();
  assert.equal(window.getSelection()?.toString(), "clip@directory.test");
});
