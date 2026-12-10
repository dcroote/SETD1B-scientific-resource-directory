import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { closest } from "../src/dom.ts";
import {
  Html,
  escapeHtml,
  html,
  joinHtml,
  raw,
  setHtml,
  type HtmlValue,
} from "../src/html.ts";
import { readStorage, writeStorage } from "../src/storage.ts";

test("escapeHtml and html escape interpolated strings and preserve safe markup", () => {
  assert.equal(
    escapeHtml(`a & "b" <c> 'd'`),
    `a &amp; &quot;b&quot; &lt;c&gt; &#39;d&#39;`,
  );
  const value = html`<a title="${`a & "b" <c> 'd'`}">${"<script>"}</a>`;
  assert.ok(value instanceof Html);
  assert.equal(
    value.markup,
    `<a title="a &amp; &quot;b&quot; &lt;c&gt; &#39;d&#39;">&lt;script&gt;</a>`,
  );
});

test("html preserves 0, omits false/null/undefined, and flattens nested Html and arrays", () => {
  const show = false;
  const nested: HtmlValue[] = [
    html`<b>${"A & B"}</b>`,
    [" / ", 0, null, undefined, false],
  ];
  const value = html`<div>${0}${show && html`<p>hidden</p>`}${null}${undefined}${nested}</div>`;
  assert.equal(value.markup, "<div>0<b>A &amp; B</b> / 0</div>");
});

test("raw passes trusted markup through without escaping", () => {
  const modelName = raw("<i>Gene</i><sup>tm1</sup>");
  assert.ok(modelName instanceof Html);
  assert.equal(
    html`<span>${modelName}</span>`.markup,
    "<span><i>Gene</i><sup>tm1</sup></span>",
  );
});

test("joinHtml drops empty items, keeps 0, and renders separators safely", () => {
  assert.equal(
    joinHtml(
      ["A & B", "", false, null, undefined, html``, [], 0, html`<i>ok</i>`],
      " · ",
    ).markup,
    "A &amp; B · 0 · <i>ok</i>",
  );
  assert.equal(
    joinHtml(["first", html`<span>second</span>`], html`<br>`).markup,
    "first<br><span>second</span>",
  );
  assert.equal(joinHtml(["x", "y"], " & ").markup, "x &amp; y");
  assert.equal(joinHtml([false, "", null, undefined, html``], ", ").markup, "");
});

test("setHtml writes rendered markup directly into an element", (t) => {
  const dom = new JSDOM("");
  t.after(() => dom.window.close());
  const target = dom.window.document.createElement("div");
  setHtml(target, [html`<b>${"A & B"}</b>`, false, null, html`<i>ok</i>`]);
  assert.equal(target.innerHTML, "<b>A &amp; B</b><i>ok</i>");
});

test("closest resolves matching ancestor HTMLElement and ignores non-Element targets", (t) => {
  const dom = new JSDOM(
    '<div><button data-act="go"><span>Label</span></button></div>',
  );
  t.after(() => dom.window.close());
  const { document, window } = dom.window;
  const span = document.querySelector("span");
  const button = document.querySelector("button");
  assert.ok(span && button);

  let matched: HTMLElement | null = null;
  document.addEventListener("click", (event) => {
    matched = closest(event, "[data-act]");
  });
  span.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(matched, button);

  const nonElementEvent = new window.Event("custom");
  assert.equal(closest(nonElementEvent, "[data-act]"), null);
});

test("readStorage and writeStorage handle valid storage, throwing methods, and a throwing localStorage getter", (t) => {
  const dom = new JSDOM("", { url: "https://directory.test/" });
  t.after(() => dom.window.close());
  const win = dom.window;

  assert.equal(readStorage(win, "missing"), null);
  writeStorage(win, "k", "value");
  assert.equal(readStorage(win, "k"), "value");

  Object.defineProperty(win.Storage.prototype, "getItem", {
    configurable: true,
    value: () => {
      throw new Error("denied");
    },
  });
  Object.defineProperty(win.Storage.prototype, "setItem", {
    configurable: true,
    value: () => {
      throw new Error("quota");
    },
  });
  assert.equal(readStorage(win, "k"), null);
  assert.doesNotThrow(() => writeStorage(win, "k", "v"));

  let getterCalls = 0;
  Object.defineProperty(win, "localStorage", {
    configurable: true,
    get() {
      getterCalls++;
      throw new Error("SecurityError");
    },
  });
  assert.equal(readStorage(win, "k"), null);
  assert.doesNotThrow(() => writeStorage(win, "k", "v"));
  assert.equal(getterCalls, 2);
});
