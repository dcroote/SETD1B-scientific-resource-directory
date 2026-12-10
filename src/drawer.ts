import type { Catalog } from "./catalog.ts";
import { comparisonHtml } from "./comparison.ts";
import { detailHtml } from "./details.ts";
import { closest, element } from "./dom.ts";
import { html, setHtml } from "./html.ts";
import type { Query } from "./search.ts";
import type { Resource } from "./types.ts";
import { MAX_COMPARE, compareButtonLabel, typeBadge } from "./ui.ts";

export function dismissOnBackdrop(dialog: HTMLDialogElement): void {
  // With padding: 0 on <dialog> and full-bleed inner chrome, clicks outside
  // the dialog surface hit the <dialog> element itself. Requiring pointerdown
  // on the backdrop prevents closing when drag-selecting text out of the dialog.
  let backdropDown = false;
  dialog.addEventListener("pointerdown", (e) => {
    backdropDown = e.target === dialog;
  });
  dialog.addEventListener("click", (e) => {
    const shouldClose = e.target === dialog && (backdropDown || e.detail === 0);
    backdropDown = false;
    if (shouldClose) dialog.close();
  });
}

function selectText(el: Element | null, document: Document): void {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const selection = document.getSelection();
  if (!selection) return;
  selection.removeAllRanges();
  selection.addRange(range);
}

interface DrawerOptions {
  readonly catalog: Catalog;
  readonly document: Document;
  readonly rowsEl: HTMLElement;
  readonly focusFallback: HTMLElement;
  readonly picked: ReadonlyMap<string, Resource>;
  readonly getQuery: () => Query;
  readonly onTogglePick: (id: string) => void;
}

export function setupDrawer({
  catalog,
  document,
  rowsEl,
  focusFallback,
  picked,
  getQuery,
  onTogglePick,
}: DrawerOptions) {
  const defaultView = document.defaultView;
  if (!defaultView) throw new Error("Drawer needs a document with a window");
  const window: Window & typeof globalThis = defaultView;

  const drawer = element(document, "#drawer", "dialog");
  const drawerType = element(document, "#d-type");
  const drawerBody = element(document, "#d-body");
  const drawerClose = element(document, "#d-close", "button");
  const announceEl = element(document, "#announce");

  let lastFocus: HTMLElement | null = null;
  let openId: string | null = null;
  let announceTimer: number | undefined;
  const copyTimers = new Map<HTMLElement, number>();

  function announce(message: string): void {
    window.clearTimeout(announceTimer);
    announceEl.textContent = "";
    announceTimer = window.setTimeout(() => {
      announceEl.textContent = message;
    }, 50);
  }

  function showDrawer(wide: boolean): void {
    drawer.classList.toggle("wide", wide);
    if (!drawer.open) drawer.showModal();
    drawerBody.scrollTop = 0;
    drawerClose.focus();
  }

  function openItem(id: string, trigger?: HTMLElement): void {
    const resource = catalog.byId.get(id);
    if (!resource) return;
    if (trigger) lastFocus = trigger;
    openId = id;
    setHtml(drawerType, typeBadge(resource, true));
    setHtml(
      drawerBody,
      detailHtml(resource, catalog, getQuery(), picked.has(id)),
    );
    showDrawer(false);
    if (window.location.hash !== "#" + id)
      window.history.replaceState(null, "", "#" + id);
  }

  function openCompare(trigger?: HTMLElement): void {
    if (trigger) lastFocus = trigger;
    openId = null;
    setHtml(drawerType, html`<span class="eyebrow">Compare</span>`);
    setHtml(drawerBody, comparisonHtml([...picked.values()], catalog));
    showDrawer(true);
  }

  drawer.addEventListener("close", () => {
    if (drawer.open) return;
    const closedId = openId;
    const trigger = lastFocus;
    openId = null;
    lastFocus = null;
    if (closedId && window.location.hash === "#" + closedId) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
    }
    const rowTrigger = closedId
      ? [...rowsEl.querySelectorAll<HTMLElement>("[data-open]")].find(
          (button) => button.dataset.open === closedId,
        )
      : undefined;
    const target = trigger && document.contains(trigger) ? trigger : rowTrigger;
    (target ?? focusFallback).focus();
  });

  drawerClose.addEventListener("click", () => drawer.close());
  dismissOnBackdrop(drawer);

  drawerBody.addEventListener("click", (e) => {
    const cp = closest(e, "[data-copy]");
    if (cp?.dataset.copy) {
      const text = cp.dataset.copy;
      const email = cp.closest(".contact")?.querySelector(".email") ?? null;
      const done = () => {
        const prev = copyTimers.get(cp);
        if (prev !== undefined) window.clearTimeout(prev);
        cp.textContent = "Copied";
        announce("Copied " + text);
        copyTimers.set(
          cp,
          window.setTimeout(() => {
            cp.textContent = "Copy";
            copyTimers.delete(cp);
          }, 1400),
        );
      };
      const fallback = () => {
        selectText(email, document);
        announce("Address selected; press Ctrl+C or Command+C to copy");
      };
      try {
        const clipboard = window.navigator.clipboard;
        if (!clipboard?.writeText) {
          fallback();
          return;
        }
        void clipboard.writeText(text).then(done, fallback);
      } catch {
        fallback();
      }
      return;
    }

    const openBtn = closest(e, "[data-open]");
    if (openBtn?.dataset.open) {
      openItem(openBtn.dataset.open);
      return;
    }

    const toggleBtn = closest(e, "[data-pick-toggle]");
    if (toggleBtn?.dataset.pickToggle) {
      const id = toggleBtn.dataset.pickToggle;
      const was = picked.has(id);
      onTogglePick(id);
      const now = picked.has(id);
      toggleBtn.textContent = compareButtonLabel(now);
      toggleBtn.focus();
      announce(
        now
          ? "Added to comparison"
          : was
            ? "Removed from comparison"
            : `Comparison is full: remove one of the ${MAX_COMPARE} first`,
      );
    }
  });

  const fromHash = () => {
    const id = window.location.hash.slice(1);
    if (id && catalog.byId.has(id)) openItem(id);
    else if (drawer.open) drawer.close();
  };
  window.addEventListener("hashchange", fromHash);

  return { openItem, openCompare, syncFromHash: fromHash };
}
