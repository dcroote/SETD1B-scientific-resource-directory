// The values build.ts fills into index.html's {{placeholders}}, made from a directory's
// content. Pure functions: build.ts does the file reading and bundling.
import { escapeHtml } from "../src/html.ts";
import type { SiteConfig } from "../src/types.ts";
import { DATA_FILE, LLMS_FILE } from "./agent-files.ts";

const SVG_PREAMBLE = /<\?xml[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/gi;

function stripSvgPreamble(svg: string): string {
  return svg.replace(SVG_PREAMBLE, "").trim();
}

function parseAsOfIso(asOf: string): string {
  const date = new Date(asOf);
  if (Number.isNaN(date.getTime()))
    throw new Error(`asOf is not a date: ${asOf}`);
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

// The brand palette as custom properties, placed before src/styles.css.
export function paletteCss(palette: SiteConfig["palette"]) {
  const tokens = Object.entries(palette).map(
    ([name, [light, dark]]) => `  --${name}: light-dark(${light}, ${dark});`,
  );
  return `:root {\n${tokens.join("\n")}\n}\n`;
}

// The logo file, ready to sit inside the header link.
export function logoSvg(svg: string) {
  const markup = stripSvgPreamble(svg);
  const openMatch = /^<svg(?:\s[^<>]*)?>/i.exec(markup);
  const openCount = markup.match(/<svg(?=[\s>])/gi)?.length ?? 0;
  const closeCount = markup.match(/<\/svg>/gi)?.length ?? 0;
  if (
    !openMatch ||
    !/<\/svg>$/i.test(markup) ||
    openCount !== 1 ||
    closeCount !== 1
  ) {
    throw new Error("logo.svg must contain a single <svg> element");
  }
  let openTag = openMatch[0].slice(0, -1);
  const rest = markup.slice(openMatch[0].length - 1);
  let hasClass = false;
  openTag = openTag.replace(
    /(\sclass\s*=\s*)(?:"([^"]*)"|'([^']*)')/i,
    (_, prefix: string, dbl: string | undefined, sgl: string | undefined) => {
      hasClass = true;
      const quote = dbl !== undefined ? '"' : "'";
      const list = (dbl ?? sgl ?? "").trim().split(/\s+/).filter(Boolean);
      if (!list.includes("logo")) list.unshift("logo");
      return `${prefix}${quote}${list.join(" ")}${quote}`;
    },
  );
  if (!hasClass) {
    openTag = openTag.replace(/^<svg/i, (tag) => `${tag} class="logo"`);
  }
  if (!/\saria-hidden\s*=/i.test(openTag)) openTag += ' aria-hidden="true"';
  if (!/\sfocusable\s*=/i.test(openTag)) openTag += ' focusable="false"';
  return openTag + rest;
}

export const faviconUri = (svg: string) =>
  "data:image/svg+xml," +
  stripSvgPreamble(svg)
    .replace(/\s+/g, " ")
    .replace(/"/g, "'")
    .replace(/[%#<>]/g, encodeURIComponent);

function jsonLdFor(site: SiteConfig, dateModified: string) {
  const { condition } = site;
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: site.title,
    description: site.description,
    inLanguage: "en",
    dateModified,
    ...(condition && {
      about: {
        "@type": "MedicalCondition",
        name: condition.name,
        ...(condition.alternateName && {
          alternateName: condition.alternateName,
        }),
        ...(condition.omim && {
          code: {
            "@type": "MedicalCode",
            code: condition.omim,
            codingSystem: "OMIM",
          },
        }),
      },
    }),
    publisher: {
      "@type": "Organization",
      name: site.organization.name,
      url: site.organization.url,
    },
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

// schema.org structured data for the page, safe to place inside a <script> element.
export function jsonLd(site: SiteConfig, asOf: string) {
  return jsonLdFor(site, parseAsOfIso(asOf));
}

// Every placeholder in index.html, given the content folder's logo and favicon files.
export function placeholders(
  site: SiteConfig,
  asOf: string,
  files: { logo: string; favicon: string },
): Record<string, string> {
  const [themeColorLight, themeColorDark] = site.palette.bg;
  const asOfIso = parseAsOfIso(asOf);
  const asOfLabel = `${asOfIso.slice(0, 16).replace("T", " ")} UTC`;
  return {
    title: escapeHtml(site.title),
    description: escapeHtml(site.description),
    gene: escapeHtml(site.gene),
    organization: escapeHtml(site.organization.name),
    organizationUrl: escapeHtml(site.organization.url),
    pubmedUrl: escapeHtml(site.pubmedUrl),
    themeColorLight: escapeHtml(themeColorLight),
    themeColorDark: escapeHtml(themeColorDark),
    favicon: escapeHtml(faviconUri(files.favicon)),
    logo: logoSvg(files.logo),
    jsonLd: jsonLdFor(site, asOfIso),
    asOfIso: escapeHtml(asOfIso),
    asOfLabel: escapeHtml(asOfLabel),
    dataFile: DATA_FILE,
    llmsFile: LLMS_FILE,
    // HTML written by the directory's curators.
    scopeNote: site.scopeNote,
  };
}

// Replace each {{name}} in the template. Every placeholder must have a value.
export function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined)
      throw new Error(`index.html uses an unknown placeholder {{${name}}}`);
    return value;
  });
}
