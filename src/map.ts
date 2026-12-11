/* The map above the search box: institutions as points, sized by how many records come from
   each, and arcs between places whose people published together. Places too close to tell
   apart at the current zoom share a point; selecting that point zooms in to separate them.
   Selecting a single place lists its records, which open in the detail drawer through their
   #id links. */
import type { Catalog } from "./catalog.ts";
import { closest, element } from "./dom.ts";
import { html, joinHtml, setHtml, type Html } from "./html.ts";
import { pluralize } from "./presentation.ts";
import type { Place, Resource } from "./types.ts";
import { displayTitle, typeBadge } from "./ui.ts";
import { LAND, MAP_HEIGHT, MAP_WIDTH, project } from "./world.ts";

/** Points closer than this on screen merge, so each keeps a 24px target of its own. */
export const TARGET_PX = 24;
/** The least space between the edges of two dots on screen; closer dots merge. */
const GAP_PX = 3;
const MIN_DOT_PX = 8;
/** The closest the map zooms in: Natural Earth 1:110m coastlines get coarse past this. */
export const MAX_ZOOM = 5;

export interface MapPoint {
  /** The id of the point's first place, the one with the most records. */
  readonly id: string;
  /** Map units of the point's first place. */
  readonly x: number;
  readonly y: number;
  readonly places: readonly Place[];
  readonly records: readonly Resource[];
}

export interface MapArc {
  readonly from: MapPoint;
  readonly to: MapPoint;
  readonly papers: readonly Resource[];
}

export interface MapModel {
  readonly points: readonly MapPoint[];
  readonly arcs: readonly MapArc[];
}

type MapSource = Pick<Catalog, "places" | "collaborations" | "byId">;

/** How the map is drawn: its zoom, where 1 shows the whole map, and the screen pixels per
    map unit of the whole map, its width in pixels over MAP_WIDTH. */
export interface Scale {
  readonly zoom: number;
  readonly unitPx: number;
}

/** Dot diameter in pixels: its area grows with the number of records. */
export const dotPx = (records: number, unitPx: number) =>
  Math.max(MIN_DOT_PX, (6 + 2 * Math.sqrt(records)) * unitPx);

/** Points and arcs at a scale. */
export function mapModel(
  { places, collaborations, byId }: MapSource,
  { zoom, unitPx }: Scale = { zoom: 1, unitPx: 1 },
): MapModel {
  const record = (id: string) => {
    const r = byId.get(id);
    if (!r) throw new Error(`Unknown record on the map: ${id}`);
    return r;
  };

  // Each place starts as its own point. Points whose dots would touch at this zoom merge,
  // into the point with more records, until no two touch.
  type Group = { x: number; y: number; places: Place[]; records: Set<string> };
  let groups: Group[] = [...places]
    .sort((a, b) => b.records.length - a.records.length)
    .map((place) => {
      const [x, y] = project(...place.at);
      return { x, y, places: [place], records: new Set(place.records) };
    });
  const touch = (a: Group, b: Group) =>
    Math.hypot(a.x - b.x, a.y - b.y) * zoom * unitPx <
    Math.max(
      TARGET_PX,
      (dotPx(a.records.size, unitPx) + dotPx(b.records.size, unitPx)) / 2 +
        GAP_PX,
    );
  for (let merged = true; merged;) {
    merged = false;
    for (const [i, a] of groups.entries()) {
      const b = groups.slice(i + 1).find((other) => touch(a, other));
      if (!b) continue;
      const [big, small] = b.records.size > a.records.size ? [b, a] : [a, b];
      big.places.push(...small.places);
      for (const id of small.records) big.records.add(id);
      groups = groups.filter((g) => g !== small);
      merged = true;
      break;
    }
  }
  const groupOf = new Map<string, Group>(
    groups.flatMap((g) => g.places.map((p) => [p.id, g] as const)),
  );

  const pointOf = new Map<Group, MapPoint>();
  const points = groups.map((g) => {
    const point: MapPoint = {
      id: g.places[0]?.id ?? "",
      x: g.x,
      y: g.y,
      places: g.places,
      records: [...g.records].map(record),
    };
    pointOf.set(g, point);
    return point;
  });

  const arcs = new Map<
    string,
    { from: MapPoint; to: MapPoint; ids: string[] }
  >();
  for (const { between, papers } of collaborations) {
    const [from, to] = between.map((id) => {
      const group = groupOf.get(id);
      const point = group && pointOf.get(group);
      if (!point) throw new Error(`Unknown place in a collaboration: ${id}`);
      return point;
    });
    // Collaborations within one point have no line to draw; its card still lists them.
    if (!from || !to || from === to) continue;
    const key = [from.id, to.id].sort().join(" ");
    const arc = arcs.get(key) ?? { from, to, ids: [] };
    arc.ids.push(...papers);
    arcs.set(key, arc);
  }

  return {
    points,
    arcs: [...arcs.values()].map(({ from, to, ids }) => ({
      from,
      to,
      papers: [...new Set(ids)].map(record),
    })),
  };
}

/** The part of the map in view, in map units. */
export interface View {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export const WORLD: View = { x: 0, y: 0, zoom: 1 };

/** The view that fits a point's places, centered on them and kept inside the map. */
export function zoomTo(point: MapPoint, from: View = WORLD): View {
  const at = point.places.map((p) => project(...p.at));
  const xs = at.map(([x]) => x);
  const ys = at.map(([, y]) => y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  // The places fill about half the view, so their neighbors show around them.
  const fit = Math.min(
    (0.5 * MAP_WIDTH) / (x1 - x0 || 1),
    (0.5 * MAP_HEIGHT) / (y1 - y0 || 1),
  );
  // At least twice as close as before, so each selection makes progress.
  const zoom = Math.min(MAX_ZOOM, Math.max(2 * from.zoom, fit));
  const w = MAP_WIDTH / zoom;
  const h = MAP_HEIGHT / zoom;
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  return {
    x: clamp((x0 + x1) / 2 - w / 2, MAP_WIDTH - w),
    y: clamp((y0 + y1) / 2 - h / 2, MAP_HEIGHT - h),
    zoom,
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A curve from one point to the other that bows upward, more for longer lines. */
export function arcPath(a: { x: number; y: number }, b: typeof a): string {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  const dx = right.x - left.x;
  const dy = right.y - left.y;
  const len = Math.hypot(dx, dy) || 1;
  // Capped, so arcs across the map stay inside it.
  const bow = Math.min(0.22 * len, 70);
  // The normal to the left of left→right, which points up the map.
  const cx = (left.x + right.x) / 2 + (dy / len) * bow;
  const cy = (left.y + right.y) / 2 - (dx / len) * bow;
  return `M${r1(left.x)} ${r1(left.y)}Q${r1(cx)} ${r1(cy)} ${r1(right.x)} ${r1(right.y)}`;
}

function partnersOf(model: MapModel, p: MapPoint): MapPoint[] {
  return model.arcs.flatMap((a) =>
    a.from === p ? [a.to] : a.to === p ? [a.from] : [],
  );
}

function pointLabel(
  p: MapPoint,
  partners: readonly MapPoint[],
  zooms: boolean,
): string {
  const where = p.places.map((pl) => `${pl.name}, ${pl.city}`).join("; ");
  const count = pluralize(p.records.length, "record");
  const links = partners.length
    ? `, published with ${pluralize(partners.length, "other place")}`
    : "";
  return `${where}: ${count}${links}${zooms ? ". Zoom in" : ""}`;
}

function cardHtml(
  byId: Catalog["byId"],
  collaborators: ReadonlyMap<string, readonly Place[]>,
  p: MapPoint,
  zooms: boolean,
): Html {
  if (zooms) {
    return html`<p class="atlas-hint">${pluralize(p.places.length, "place")} close together. Select to zoom in.</p>
      <ul class="atlas-names">${p.places.map(
        (place) =>
          html`<li><strong>${place.name}</strong> <span>${place.city} · ${pluralize(place.records.length, "record")}</span></li>`,
      )}</ul>`;
  }
  return html`${p.places.map((place) => {
    const others = collaborators.get(place.id) ?? [];
    const records = place.records.flatMap((id) => byId.get(id) ?? []);
    return html`<section class="atlas-place">
      <h3>${place.name}</h3>
      <p class="atlas-city">${place.city}</p>
      <ul class="atlas-records">${records.map(
        (r) =>
          html`<li><a href="#${r.id}">${typeBadge(r)}<span>${displayTitle(r)}</span></a></li>`,
      )}</ul>
      ${
        others.length
          ? html`<p class="atlas-with"><span class="eyebrow">Published with</span> ${joinHtml(
              others.map((o) => o.name),
              "; ",
            )}</p>`
          : ""
      }
    </section>`;
  })}`;
}

export function startMap(catalog: Catalog, document: Document): void {
  if (!catalog.places.length) return;
  const view0 = document.defaultView;
  if (!view0) throw new Error("The map needs a document with a window");
  const window: Window = view0;
  const figure = element(document, "#atlas");
  const stage = element(document, "#atlas-stage");
  const summary = element(document, "#atlas-sum");
  const reset = element(document, "#atlas-reset", "button");

  // Who each place published with, including places that share its point.
  const placeById = new Map(catalog.places.map((p) => [p.id, p]));
  const collaborators = new Map<string, Place[]>();
  for (const { between } of catalog.collaborations) {
    const [a, b] = between.map((id) => placeById.get(id));
    if (!a || !b) continue;
    collaborators.set(a.id, [...(collaborators.get(a.id) ?? []), b]);
    collaborators.set(b.id, [...(collaborators.get(b.id) ?? []), a]);
  }

  setHtml(
    summary,
    `${pluralize(catalog.places.length, "institution")} · ${pluralize(catalog.collaborations.length, "collaboration")}`,
  );
  setHtml(
    stage,
    html`<svg class="atlas-svg" viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" aria-hidden="true" focusable="false"><path class="atlas-land" d="${LAND}"/><g class="atlas-arcs"></g></svg><div class="atlas-dots"></div><div class="atlas-card" id="atlas-card" role="group" hidden></div>`,
  );
  const svgEl = stage.querySelector("svg");
  const arcsLayer = stage.querySelector(".atlas-arcs");
  if (!svgEl || !arcsLayer) throw new Error("Expected the map's drawing");
  const svg: SVGSVGElement = svgEl;
  const arcsEl: Element = arcsLayer;
  const dotsEl = element(stage, ".atlas-dots");
  const card = element(stage, "#atlas-card");

  // Screen pixels per map unit of the whole map. Without layout, as in tests, one.
  const unitPx = () => (stage.clientWidth || MAP_WIDTH) / MAP_WIDTH;
  let view = WORLD;
  let model: MapModel = { points: [], arcs: [] };
  let points = new Map<string, MapPoint>();
  let pinned: HTMLElement | null = null;
  // Set while Escape returns focus to a point, so that focus does not reopen its card.
  let closing = false;
  const zooms = (p: MapPoint) => p.places.length > 1 && view.zoom < MAX_ZOOM;

  // Map units to a percentage of the stage at the current view.
  const left = (x: number) => ((x - view.x) * view.zoom * 100) / MAP_WIDTH;
  const top = (y: number) => ((y - view.y) * view.zoom * 100) / MAP_HEIGHT;

  // Group places for the current zoom and size, then draw them.
  function render(): void {
    const unit = unitPx();
    model = mapModel(catalog, { zoom: view.zoom, unitPx: unit });
    points = new Map(model.points.map((p) => [p.id, p]));
    setHtml(
      arcsEl,
      model.arcs.map(
        (a) =>
          html`<path class="atlas-arc" data-ends="${a.from.id} ${a.to.id}" d="${arcPath(a.from, a.to)}"></path>`,
      ),
    );
    setHtml(
      dotsEl,
      model.points.map((p) => {
        const partners = partnersOf(model, p);
        const many = zooms(p);
        return html`<button type="button" class="atlas-dot${many ? " many" : ""}" data-point="${p.id}" data-ends="${[p, ...partners].map((x) => x.id).join(" ")}" style="width:${r1(dotPx(p.records.length, unit))}px" aria-expanded="false" aria-controls="atlas-card" aria-label="${pointLabel(p, partners, many)}"></button>`;
      }),
    );
    place();
  }

  function place(): void {
    const w = MAP_WIDTH / view.zoom;
    const h = MAP_HEIGHT / view.zoom;
    svg.setAttribute(
      "viewBox",
      `${r1(view.x)} ${r1(view.y)} ${r1(w)} ${r1(h)}`,
    );
    for (const dot of dotsEl.querySelectorAll<HTMLElement>(".atlas-dot")) {
      const p = points.get(dot.dataset.point ?? "");
      if (!p) continue;
      const x = left(p.x);
      const y = top(p.y);
      dot.style.left = `${r1(x)}%`;
      dot.style.top = `${r1(y)}%`;
      dot.hidden = x < -1 || x > 101 || y < -1 || y > 101;
    }
  }

  function show(button: HTMLElement | null): void {
    const point = button && points.get(button.dataset.point ?? "");
    stage.toggleAttribute("data-active", Boolean(point));
    const ends = new Set(button?.dataset.ends?.split(" "));
    for (const el of stage.querySelectorAll<HTMLElement | SVGElement>(
      "[data-ends]",
    )) {
      const own = el.dataset.ends?.split(" ") ?? [];
      const on = el.matches(".atlas-arc")
        ? own.includes(point?.id ?? "")
        : ends.has(own[0] ?? "");
      el.classList.toggle("on", Boolean(point) && on);
    }
    if (!point || !button) {
      card.hidden = true;
      return;
    }
    setHtml(card, cardHtml(catalog.byId, collaborators, point, zooms(point)));
    card.setAttribute("aria-label", point.places.map((p) => p.name).join("; "));
    const x = left(point.x) / 100;
    card.classList.toggle("flip", x > 0.55);
    card.style.setProperty("--x", String(x));
    card.style.setProperty("--y", String(top(point.y) / 100));
    // Right after its point, so Tab moves from the point into the card's links.
    button.after(card);
    card.hidden = false;
  }

  function pin(button: HTMLElement | null): void {
    pinned?.setAttribute("aria-expanded", "false");
    pinned = button;
    pinned?.setAttribute("aria-expanded", "true");
    card.classList.toggle("pinned", Boolean(button));
    show(button);
  }

  let frame: number | undefined;
  function go(next: View, focusId?: string): void {
    pin(null);
    stage.append(card);
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    const from = view;
    // Fade the edges from the start of a zoom in; keep them until the whole map is back.
    if (next.zoom > 1) stage.classList.add("zoomed");
    const finish = () => {
      view = next;
      render();
      reset.hidden = next.zoom === 1;
      stage.classList.toggle("zoomed", next.zoom > 1);
      if (focusId) {
        // Focus the point that now holds the place the reader zoomed toward.
        const target = model.points.find((p) =>
          p.places.some((pl) => pl.id === focusId),
        );
        dotsEl
          .querySelector<HTMLElement>(`[data-point="${target?.id ?? ""}"]`)
          ?.focus({ preventScroll: true });
      }
    };
    const still =
      !("requestAnimationFrame" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return finish();
    // Ease the view in log-zoom so the motion feels even, then lay out the new points.
    const start = window.performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 450);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      view = {
        x: from.x + (next.x - from.x) * e,
        y: from.y + (next.y - from.y) * e,
        zoom: from.zoom * (next.zoom / from.zoom) ** e,
      };
      place();
      if (t < 1) frame = window.requestAnimationFrame(step);
      else finish();
    };
    frame = window.requestAnimationFrame(step);
  }

  stage.addEventListener("click", (e) => {
    const dot = closest(e, ".atlas-dot");
    if (!dot) return;
    const point = points.get(dot.dataset.point ?? "");
    if (point && zooms(point)) go(zoomTo(point, view), point.id);
    else pin(dot === pinned ? null : dot);
  });
  stage.addEventListener("pointerover", (e) => {
    if (!pinned) show(closest(e, ".atlas-dot"));
  });
  stage.addEventListener("pointerleave", () => {
    if (!pinned) show(null);
  });
  stage.addEventListener("focusin", (e) => {
    const dot = closest(e, ".atlas-dot");
    if (!pinned && !closing && dot) show(dot);
  });
  stage.addEventListener("focusout", (e) => {
    const next = e.relatedTarget;
    if (!pinned && !(next instanceof Node && stage.contains(next))) show(null);
  });
  reset.addEventListener("click", () => go(WORLD));
  document.addEventListener("click", (e) => {
    if (pinned && !closest(e, "#atlas-stage")) pin(null);
  });
  document.addEventListener("keydown", (e) => {
    // An open dialog, such as the drawer, takes Escape for itself.
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (pinned) {
      const button = pinned;
      pin(null);
      closing = true;
      button.focus();
      closing = false;
    } else if (view.zoom > 1 && stage.contains(document.activeElement)) {
      go(WORLD);
    }
  });

  figure.hidden = false;
  render();
  // Regroup when the map's width changes, as when a phone turns.
  let width = stage.clientWidth;
  const resized = () => {
    if (Math.abs(stage.clientWidth - width) < 20) return;
    width = stage.clientWidth;
    pin(null);
    stage.append(card);
    render();
  };
  if ("ResizeObserver" in window) new ResizeObserver(resized).observe(stage);
}
