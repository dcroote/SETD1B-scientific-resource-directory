import assert from "node:assert/strict";
import { test } from "node:test";
import { content } from "#content/index.ts";
import { omit } from "./fixtures.ts";
import { faviconUri, fill, logoSvg, paletteCss, placeholders } from "./page.ts";
import type { SiteConfig } from "../src/types.ts";

const svgFiles = { logo: "<svg><rect/></svg>", favicon: "<svg><rect/></svg>" };
const jsonLd = (site: SiteConfig, asOf: string) =>
  placeholders(site, asOf, svgFiles).jsonLd;

test("paletteCss emits light-dark custom properties for every brand token", () => {
  const css = paletteCss(content.site.palette);
  assert.ok(css.startsWith(":root {\n") && css.endsWith("}\n"), css);
  for (const [name, [light, dark]] of Object.entries(content.site.palette)) {
    assert.ok(
      css.includes(`  --${name}: light-dark(${light}, ${dark});`),
      name,
    );
  }
});

test("logoSvg handles XML/comments, uppercase SVG, merges an existing class attribute, and rejects malformed or multiple SVGs", () => {
  const upper = logoSvg(
    '<?xml version="1.0"?><!-- comment --><SVG viewBox="0 0 10 10"><path d="M0 0"/></SVG>',
  );
  assert.match(
    upper,
    /^<SVG class="logo" viewBox="0 0 10 10" aria-hidden="true" focusable="false">/,
  );

  const existingClass = logoSvg(
    '<svg class="brand" viewBox="0 0 10 10"><rect/></svg>',
  );
  assert.equal(existingClass.match(/\bclass=/gi)?.length, 1, existingClass);
  assert.ok(existingClass.includes('class="logo brand"'), existingClass);

  const singleQuoted = logoSvg(
    "<svg class='brand' aria-hidden='false' focusable='true'><rect/></svg>",
  );
  assert.ok(singleQuoted.includes("class='logo brand'"), singleQuoted);
  assert.equal(singleQuoted.match(/\baria-hidden=/gi)?.length, 1, singleQuoted);
  assert.equal(singleQuoted.match(/\bfocusable=/gi)?.length, 1, singleQuoted);

  const alreadyLogo = logoSvg(
    '<svg class="logo brand" viewBox="0 0 10 10"><rect/></svg>',
  );
  assert.ok(alreadyLogo.includes('class="logo brand"'), alreadyLogo);

  assert.throws(
    () => logoSvg("<svg><rect/></svg><svg><rect/></svg>"),
    /single <svg>/,
  );
  assert.throws(
    () => logoSvg("<svg><rect/></svg><script>alert(1)</script>"),
    /single <svg>/,
  );
  assert.throws(() => logoSvg('<svg class="x"</svg>'), /single <svg>/);
});

test("faviconUri strips XML declarations, DOCTYPE, and HTML comments and encodes special characters", () => {
  const uri = faviconUri(
    '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE svg><!-- comment --><svg viewBox="0 0 16 16"><rect fill="#fff" width="100%"/></svg>',
  );
  assert.ok(uri.startsWith("data:image/svg+xml,%3Csvg"));
  assert.ok(!uri.includes("xml version"), uri);
  assert.ok(!uri.includes("DOCTYPE"), uri);
  assert.ok(!uri.includes("comment"), uri);
  assert.ok(uri.includes("fill='%23fff'"), uri);
  assert.ok(uri.includes("width='100%25'"), uri);
});

test("jsonLd includes optional condition metadata, escapes </script>, and rejects invalid asOf", () => {
  const withCondition = jsonLd(
    {
      ...content.site,
      title: "Directory </script><script>alert(1)</script>",
      condition: {
        name: "Example syndrome",
        alternateName: "EXS",
        omim: "123456",
      },
    },
    "2026-04-12T08:05:30Z",
  );
  assert.ok(!withCondition.includes("</script>"), withCondition);
  assert.ok(withCondition.includes("\\u003c/script>"), withCondition);
  const parsed = JSON.parse(withCondition) as {
    name: string;
    dateModified: string;
    about?: {
      name: string;
      alternateName?: string;
      code?: { code: string; codingSystem: string };
    };
  };
  assert.equal(parsed.name, "Directory </script><script>alert(1)</script>");
  assert.equal(parsed.dateModified, "2026-04-12T08:05:30Z");
  assert.deepEqual(parsed.about, {
    "@type": "MedicalCondition",
    name: "Example syndrome",
    alternateName: "EXS",
    code: {
      "@type": "MedicalCode",
      code: "123456",
      codingSystem: "OMIM",
    },
  });

  const withoutCondition = JSON.parse(
    jsonLd(omit(content.site, "condition"), "2026-04-12T08:05:30Z"),
  ) as { about?: unknown };
  assert.equal(withoutCondition.about, undefined);

  assert.throws(
    () => jsonLd(content.site, "not-a-date"),
    /asOf is not a date: not-a-date/,
  );
});

test("fill substitutes known placeholders and throws on unknown placeholders", () => {
  assert.equal(
    fill("<h1>{{title}}</h1>", { title: "Hello" }),
    "<h1>Hello</h1>",
  );
  assert.throws(
    () => fill("<p>{{missing}}</p>", { title: "Hello" }),
    /unknown placeholder \{\{missing\}\}/,
  );
});

test("placeholders populates build-time asOfIso and asOfLabel consistently", () => {
  const values = placeholders(content.site, "2026-04-12T08:05:30Z", svgFiles);
  assert.equal(values.asOfIso, "2026-04-12T08:05:30Z");
  assert.equal(values.asOfLabel, "2026-04-12 08:05 UTC");
});
