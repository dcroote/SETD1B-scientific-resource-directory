import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM, type DOMWindow } from "jsdom";
import { content } from "#content/index.ts";
import { startDirectory } from "../src/app.ts";
import { createCatalog, type Catalog } from "../src/catalog.ts";
import { element } from "../src/dom.ts";
import { startMap } from "../src/map.ts";
import type { FacetKey } from "../src/facets.ts";
import type { SortKey } from "../src/sorting.ts";
import { STATE_KEY, THEME_KEY } from "../src/storage.ts";
import type { DirectoryData } from "../src/types.ts";
import { buildPage, renderTemplate } from "./build.ts";
import { catalogOf } from "./fixtures.ts";

interface OpenOptions {
  sort?: unknown;
  theme?: "light" | "dark";
  narrow?: boolean;
}

const template = await renderTemplate();
let builtPagePromise: Promise<string> | undefined;
const publishedCatalog = createCatalog(content);

function getBuiltPage(): Promise<string> {
  return (builtPagePromise ??= buildPage());
}

function installDialogPolyfill(window: DOMWindow): void {
  const proto = window.HTMLDialogElement.prototype;
  if (typeof proto.showModal !== "function") {
    proto.showModal = function showModal(this: HTMLDialogElement) {
      if (this.hasAttribute("open")) {
        throw new window.DOMException(
          "Failed to execute 'showModal' on 'HTMLDialogElement': The element already has an 'open' attribute, and therefore cannot be opened modally.",
          "InvalidStateError",
        );
      }
      this.setAttribute("open", "");
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function close(
      this: HTMLDialogElement,
      returnValue?: string,
    ) {
      if (!this.hasAttribute("open")) return;
      if (returnValue !== undefined) this.returnValue = returnValue;
      this.removeAttribute("open");
      this.dispatchEvent(new window.Event("close"));
    };
  }
}

function openDom(
  t: TestContext,
  html: string,
  {
    sort,
    theme,
    runScripts,
    narrow = false,
  }: OpenOptions & { runScripts?: "dangerously" } = {},
) {
  const errors: string[] = [];
  const dom = new JSDOM(html, {
    url: "https://directory.test/",
    ...(runScripts && { runScripts }),
    beforeParse(window) {
      installDialogPolyfill(window);
      if (theme) window.localStorage.setItem(THEME_KEY, theme);
      if (sort !== undefined)
        window.localStorage.setItem(STATE_KEY, JSON.stringify({ sort }));
      window.matchMedia = (media) =>
        Object.assign(new window.EventTarget(), {
          media,
          matches: narrow && media.includes("max-width: 880px"),
          onchange: null,
          addListener() {},
          removeListener() {},
        });
      window.addEventListener("error", (event) => errors.push(event.message));
    },
  });
  t.after(() => {
    dom.window.close();
    assert.deepEqual(errors, [], "uncaught page errors");
  });
  return { document: dom.window.document, window: dom.window };
}

function mountCatalog(
  t: TestContext,
  catalog: Catalog,
  options: OpenOptions = {},
) {
  const { document, window } = openDom(t, template, options);
  startDirectory(catalog, document);
  return { document, window, catalog };
}

/** The page template with only the map started, for tests of the map alone. */
export function openMap(t: TestContext, catalog: Catalog) {
  const { document, window } = openDom(t, template);
  startMap(catalog, document);
  return { document, window };
}

export async function openDirectory(t: TestContext, options: OpenOptions = {}) {
  const html = await getBuiltPage();
  const { document, window } = openDom(t, html, {
    ...options,
    runScripts: "dangerously",
  });
  return { document, window, catalog: publishedCatalog, html };
}

export function openWithEntry(
  t: TestContext,
  addEntry: (data: DirectoryData) => void,
  options: OpenOptions = {},
) {
  const data = structuredClone(content.data);
  addEntry(data);
  return mountCatalog(t, createCatalog({ ...content, data }), options);
}

export function openFixtureDirectory(
  t: TestContext,
  partial: Partial<DirectoryData>,
  options: OpenOptions = {},
) {
  return mountCatalog(t, catalogOf(partial), options);
}

export function rowIds(document: Document): string[] {
  return Array.from(document.querySelectorAll("#rows [data-open]"), (el) => {
    const id = el.getAttribute("data-open");
    assert.ok(id);
    return id;
  });
}

export function facetOption(
  document: Document,
  key: FacetKey,
  value: string,
): HTMLInputElement {
  return element(
    document,
    `input[data-key="${key}"][value="${value}"]`,
    "input",
  );
}

export function ariaSort(document: Document, key: SortKey): string | null {
  return element(document, `th[data-sort="${key}"]`).getAttribute("aria-sort");
}

export async function runSearch(document: Document, value: string) {
  const window = document.defaultView;
  assert.ok(window);
  const query = element(document, "#q", "input");
  const searched = new Promise<void>((resolve) => {
    const observer = new window.MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(element(document, "#rows"), { childList: true });
  });
  query.value = value;
  query.dispatchEvent(new window.Event("input", { bubbles: true }));
  await searched;
}
