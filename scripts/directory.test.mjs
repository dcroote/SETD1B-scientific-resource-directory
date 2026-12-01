import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInContext } from "node:vm";
import { JSDOM } from "jsdom";

const read = (path) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");
const builtPage = read("dist/index.html");

function openPage(t, html) {
  const errors = [];
  const dom = new JSDOM(html, {
    url: "https://directory.test/",
    runScripts: "dangerously",
    beforeParse(window) {
      window.matchMedia = () => ({ matches: false, addEventListener() {} });
      window.addEventListener("error", (event) => errors.push(event.message));
    },
  });
  t.after(() => {
    dom.window.close();
    assert.deepEqual(errors, [], "uncaught page errors");
  });
  return dom;
}

function openDirectory(t) {
  const dom = openPage(t, builtPage);
  return {
    document: dom.window.document,
    catalog: runInContext("INV", dom.getInternalVMContext()),
  };
}

function openWithEntry(t, collection, overrides) {
  // jsdom leaves external scripts unloaded. Load the source catalog, add the
  // fixture to both indexes, then start the UI with that catalog.
  const dom = openPage(t, read("index.html"));
  const context = dom.getInternalVMContext();
  const catalog = runInContext(read("src/data.js") + "\nINV", context, {
    filename: "src/data.js",
  });
  const entries = catalog[collection];
  const entry = { ...entries[0], ...overrides };
  entries.push(entry);
  catalog.all.push(entry);
  runInContext(read("src/app.js"), context, { filename: "src/app.js" });
  return { document: dom.window.document, catalog };
}

function rowIds(document) {
  return Array.from(document.querySelectorAll("#rows [data-open]"), (button) =>
    button.getAttribute("data-open"),
  );
}

test("the built page renders every catalog entry and announces the row count", (t) => {
  const { document, catalog } = openDirectory(t);
  const ids = rowIds(document);
  assert.deepEqual(ids.sort(), Array.from(catalog.all, (r) => r.id).sort());
  assert.equal(
    document.querySelector("#count").textContent,
    `${ids.length} resources`,
  );
});

test("an uncited model renders in the table and opens its detail drawer", (t) => {
  const { document } = openWithEntry(t, "models", {
    id: "m-test-uncited",
    refs: [],
    uses: [],
  });
  const button = document.querySelector('#rows [data-open="m-test-uncited"]');
  assert.ok(button, "the model without citations should have a result row");
  button.click();
  assert.equal(document.querySelector("#drawer").hidden, false);
  assert.equal(
    document.querySelector("#d-title").textContent,
    button.textContent,
  );
  const fields = Array.from(
    document.querySelectorAll("#drawer dt"),
    (dt) => dt.textContent,
  );
  assert.ok(fields.includes("Organism"));
  assert.ok(!fields.includes("Senior authors"));
});

test("a newly curated dataset participates in the All and Datasets species filters", (t) => {
  const id = "d-test-mouse";
  const { document } = openWithEntry(t, "datasets", { id, species: ["Mouse"] });
  assert.equal(document.querySelector("#fs-sp").hidden, false);
  document.querySelector("#f-sp-Mouse").click();
  assert.ok(rowIds(document).includes(id));
  document.querySelector("#tab-dataset").click();
  assert.equal(document.querySelector("#f-sp-Mouse").checked, true);
  assert.ok(rowIds(document).includes(id));
});

test("each resource appears on the tab for its catalog type", (t) => {
  // A curator can reclassify a tool while its earlier subclass is still present.
  const { document, catalog } = openWithEntry(t, "references", {
    id: "r-test-reclassified",
    type: "reference",
    rclass: "tool",
  });
  const typesByTab = {
    paper: ["paper"],
    model: ["model"],
    dataset: ["dataset"],
    reagents: ["reagent", "antibody"],
    refs: ["reference"],
    tool: ["tool"],
    service: ["service"],
    gap: ["gap"],
  };
  for (const [tab, types] of Object.entries(typesByTab)) {
    document.getElementById("tab-" + tab).click();
    const expected = Array.from(catalog.all)
      .filter((r) => types.includes(r.type))
      .map((r) => r.id);
    assert.deepEqual(rowIds(document).sort(), expected.sort(), tab);
  }
});

test("a tab card predicts its row count when switching clears a filter", (t) => {
  const { document, catalog } = openDirectory(t);
  document.querySelector("#tab-reagents").click();
  document.querySelector("#f-rtype-antibody").click();
  assert.equal(rowIds(document).length, catalog.antibodies.length);

  const papers = document.querySelector("#tab-paper");
  const advertised = Number(papers.querySelector(".n").textContent);
  papers.click();
  const ids = rowIds(document);
  assert.equal(ids.length, catalog.papers.length);
  assert.equal(advertised, ids.length);
});

test("switching tabs keeps a shared species filter and drops only the reagent filter", (t) => {
  const { document, catalog } = openDirectory(t);
  document.querySelector("#tab-reagents").click();
  document.querySelector("#f-rtype-antibody").click();
  document.querySelector("#f-sp-Mouse").click();

  const papers = document.querySelector("#tab-paper");
  const advertised = Number(papers.querySelector(".n").textContent);
  papers.click();
  assert.equal(document.querySelector("#f-sp-Mouse").checked, true);
  const expected = Array.from(catalog.papers)
    .filter((paper) => paper.species.includes("Mouse"))
    .map((paper) => paper.id);
  assert.deepEqual(rowIds(document).sort(), expected.sort());
  assert.equal(advertised, expected.length);

  document.querySelector("#tab-reagents").click();
  assert.equal(document.querySelector("#f-rtype-antibody").checked, false);
});

test("facet options count other filters and combine selections within their own group", (t) => {
  const { document, catalog } = openDirectory(t);
  document.querySelector("#tab-reagents").click();
  document.querySelector("#f-sp-Human").click();
  document.querySelector("#f-rtype-antibody").click();

  const expression = document.querySelector("#f-rtype-expr");
  const humanConstructs = catalog.reagents.filter(
    (r) => r.rclass === "expr" && r.species.includes("Human"),
  );
  assert.equal(
    Number(expression.closest("label").querySelector(".n").textContent),
    humanConstructs.length,
  );
  expression.click();
  const expected = [
    ...catalog.antibodies.filter((r) => r.species.includes("Human")),
    ...humanConstructs,
  ];
  assert.deepEqual(rowIds(document).sort(), expected.map((r) => r.id).sort());
});

test("keyboard tab navigation retains the search when a filter is cleared", async (t) => {
  const { document, catalog } = openDirectory(t);
  const window = document.defaultView;
  const query = document.querySelector("#q");
  const paper = catalog.papers.find((r) => r.pmid);
  const searched = new Promise((resolve) => {
    const observer = new window.MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(document.querySelector("#rows"), { childList: true });
  });
  query.value = String(paper.pmid);
  query.dispatchEvent(new window.Event("input", { bubbles: true }));
  await searched;

  document.querySelector("#tab-paper").click();
  const expected = rowIds(document);
  assert.ok(expected.includes(paper.id));
  assert.ok(expected.length < catalog.papers.length);
  document.querySelector("#tab-reagents").click();
  document.querySelector("#f-rtype-antibody").click();
  assert.equal(
    Number(document.querySelector("#tab-paper .n").textContent),
    expected.length,
  );
  document
    .querySelector("#tab-reagents")
    .dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Home", bubbles: true }),
    );
  document
    .querySelector("#tab-all")
    .dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
  assert.equal(document.activeElement.id, "tab-paper");
  assert.equal(query.value, String(paper.pmid));
  assert.deepEqual(rowIds(document), expected);
});
