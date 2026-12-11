import assert from "node:assert/strict";
import { test } from "node:test";
import { element } from "../src/dom.ts";
import {
  MAX_ZOOM,
  WORLD,
  arcPath,
  mapModel,
  zoomTo,
  type MapPoint,
} from "../src/map.ts";
import type { Place } from "../src/types.ts";
import { MAP_HEIGHT, MAP_WIDTH, project } from "../src/world.ts";
import { openDirectory, openMap } from "./dom-harness.ts";
import { catalogOf, fixturePaper, fixturePatient } from "./fixtures.ts";

// Two places about 13 map units apart, which share a point on the whole map, and one far away.
const PLACES: Place[] = [
  {
    id: "rotterdam",
    name: "Rotterdam Institute",
    city: "Rotterdam, Netherlands",
    at: [51.91, 4.47],
    records: ["p-map-1", "p-map-2"],
  },
  {
    id: "hamburg",
    name: "Hamburg Institute",
    city: "Hamburg, Germany",
    at: [53.55, 9.97],
    records: ["p-map-3"],
  },
  {
    id: "sydney",
    name: "Sydney Hospital",
    city: "Sydney, Australia",
    at: [-33.8, 151],
    records: ["pt-map"],
  },
];

const mapCatalog = (places = PLACES) =>
  catalogOf({
    papers: ["p-map-1", "p-map-2", "p-map-3"].map((id) => fixturePaper(id)),
    patients: [fixturePatient("pt-map")],
    places,
    collaborations: [
      { between: ["rotterdam", "hamburg"], papers: ["p-map-1"] },
      { between: ["rotterdam", "sydney"], papers: ["p-map-2"] },
      { between: ["hamburg", "sydney"], papers: ["p-map-3"] },
    ],
  });

const ids = (points: readonly MapPoint[]) =>
  points.map((p) => p.places.map((pl) => pl.id));

test("project matches d3-geo's Equal Earth in the map's frame", () => {
  // Reference values from d3-geo's geoEqualEarth at the scale and translation world.ts uses.
  const cases: [number, number, number, number][] = [
    [51.91, 4.47, 510.08, 61.96],
    [49.26, -123.1, 216.25, 69.63],
    [-33.8, 151, 885.16, 363.95],
  ];
  for (const [lat, lon, x, y] of cases) {
    const [px, py] = project(lat, lon);
    assert.ok(
      Math.abs(px - x) < 0.01 && Math.abs(py - y) < 0.01,
      `${lat}, ${lon}`,
    );
  }
  const [left] = project(0, -180);
  const [right] = project(0, 180);
  assert.ok(Math.abs(left) < 0.01 && Math.abs(right - MAP_WIDTH) < 0.01);
});

test("nearby places share a point until the map zooms in, and arcs join points", () => {
  const catalog = mapCatalog();
  const world = mapModel(catalog);
  assert.deepEqual(ids(world.points), [["rotterdam", "hamburg"], ["sydney"]]);
  // The point sits on the place with more records and holds every record once.
  assert.equal(world.points[0]?.id, "rotterdam");
  assert.deepEqual(
    world.points[0]?.records.map((r) => r.id),
    ["p-map-1", "p-map-2", "p-map-3"],
  );
  // Rotterdam–Hamburg falls inside one point; the two arcs to Sydney become one.
  assert.equal(world.arcs.length, 1);
  assert.deepEqual(
    world.arcs[0]?.papers.map((r) => r.id),
    ["p-map-2", "p-map-3"],
  );

  const zoomed = mapModel(catalog, { zoom: MAX_ZOOM, unitPx: 1 });
  assert.deepEqual(ids(zoomed.points), [
    ["rotterdam"],
    ["hamburg"],
    ["sydney"],
  ]);
  assert.equal(zoomed.arcs.length, 3);
  // A narrow screen merges more: points keep a tap target apart.
  const narrow = mapModel(catalog, { zoom: MAX_ZOOM, unitPx: 0.03 });
  assert.equal(narrow.points.length, 2);
});

test("zooming to a point frames its places inside the map and always gets closer", () => {
  const [point] = mapModel(mapCatalog()).points;
  assert.ok(point);
  const view = zoomTo(point);
  assert.ok(view.zoom >= 2 && view.zoom <= MAX_ZOOM);
  assert.ok(view.x >= 0 && view.x + MAP_WIDTH / view.zoom <= MAP_WIDTH);
  assert.ok(view.y >= 0 && view.y + MAP_HEIGHT / view.zoom <= MAP_HEIGHT);
  for (const place of point.places) {
    const [x, y] = project(...place.at);
    assert.ok(x > view.x && x < view.x + MAP_WIDTH / view.zoom, place.id);
    assert.ok(y > view.y && y < view.y + MAP_HEIGHT / view.zoom, place.id);
  }
  assert.ok(zoomTo(point, { ...WORLD, zoom: 2 }).zoom >= 4);
});

test("arcs bow up the map whichever way they are drawn", () => {
  const a = { x: 100, y: 200 };
  const b = { x: 500, y: 200 };
  assert.equal(arcPath(a, b), arcPath(b, a));
  const cy = Number(arcPath(a, b).split("Q")[1]?.split(" ")[1]);
  assert.ok(cy < 200, `control point at ${cy}`);
});

test("selecting a point lists its records; selecting a shared point zooms in", (t) => {
  const { document, window } = openMap(t, mapCatalog());
  const figure = element(document, "#atlas");
  const reset = element(document, "#atlas-reset", "button");
  const card = element(document, "#atlas-card");
  const dot = (id: string) =>
    element(document, `.atlas-dot[data-point="${id}"]`, "button");
  assert.equal(figure.hidden, false);
  assert.equal(
    element(document, "#atlas-sum").textContent,
    "3 institutions · 3 collaborations",
  );
  assert.equal(document.querySelectorAll(".atlas-dot").length, 2);
  assert.equal(document.querySelectorAll(".atlas-arc").length, 1);

  const sydney = dot("sydney");
  assert.match(
    sydney.getAttribute("aria-label") ?? "",
    /^Sydney Hospital, Sydney, Australia: 1 record, published with 1 other place$/,
  );
  sydney.click();
  assert.equal(sydney.getAttribute("aria-expanded"), "true");
  assert.equal(card.hidden, false);
  assert.equal(
    sydney.nextElementSibling,
    card,
    "the card follows its point, for Tab",
  );
  assert.ok(card.querySelector('a[href="#pt-map"]'));
  assert.match(
    card.textContent ?? "",
    /Published with\s+Rotterdam Institute; Hamburg Institute/,
  );
  document.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Escape" }),
  );
  assert.equal(card.hidden, true);
  assert.equal(sydney.getAttribute("aria-expanded"), "false");

  const shared = dot("rotterdam");
  assert.ok(shared.classList.contains("many"));
  assert.match(
    shared.getAttribute("aria-label") ?? "",
    /Rotterdam Institute.*; Hamburg Institute.*Zoom in$/,
  );
  shared.click();
  assert.equal(reset.hidden, false);
  assert.ok(
    dot("rotterdam") && dot("hamburg"),
    "the shared point splits in two",
  );
  assert.equal(document.activeElement, dot("rotterdam"));
  reset.click();
  assert.equal(reset.hidden, true);
  assert.equal(document.querySelectorAll(".atlas-dot").length, 2);
});

test("a directory without places shows no map", (t) => {
  const { document } = openMap(t, catalogOf({}));
  assert.equal(element(document, "#atlas").hidden, true);
  assert.equal(element(document, "#atlas-stage").childElementCount, 0);
});

test("the built page shows the map when its content has places", async (t) => {
  const { document, catalog } = await openDirectory(t);
  assert.equal(element(document, "#atlas").hidden, catalog.places.length === 0);
  const named = Array.from(
    document.querySelectorAll(".atlas-dot"),
    (d) => d.getAttribute("aria-label") ?? "",
  ).join("\n");
  for (const place of catalog.places)
    assert.ok(named.includes(place.name), place.id);
});
