// The values build.ts fills into index.html's {{placeholders}}, made from a directory's
// content. Pure functions: build.ts does the file reading and bundling.
import type { SiteConfig } from "../src/types.ts";
import { DATA_FILE, LLMS_FILE } from "./agent-files.ts";

export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

// The brand palette as custom properties, placed before src/styles.css.
export function paletteCss(palette: SiteConfig["palette"]) {
  const tokens = Object.entries(palette).map(
    ([name, [light, dark]]) => `  --${name}: light-dark(${light}, ${dark});`,
  );
  return `:root {\n${tokens.join("\n")}\n}\n`;
}

// The logo file, ready to sit inside the header link.
export function logoSvg(svg: string) {
  const markup = svg
    .replace(/<\?xml[^>]*\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/gi, "")
    .trim();
  if (!markup.startsWith("<svg"))
    throw new Error("logo.svg must contain a single <svg> element");
  return markup.replace(
    "<svg",
    '<svg class="logo" aria-hidden="true" focusable="false"',
  );
}

export const faviconUri = (svg: string) =>
  "data:image/svg+xml," +
  svg
    .trim()
    .replace(/\s+/g, " ")
    .replace(/"/g, "'")
    .replace(/[%#<>]/g, encodeURIComponent);

// schema.org structured data for the page, safe to place inside a <script> element.
export function jsonLd(site: SiteConfig, asOf: string) {
  const modified = new Date(asOf);
  if (Number.isNaN(modified.getTime()))
    throw new Error(`asOf is not a date: ${asOf}`);
  const { condition } = site;
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: site.title,
    description: site.description,
    inLanguage: "en",
    dateModified: modified.toISOString().replace(/\.\d{3}Z$/, "Z"),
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

// Every placeholder in index.html, given the content folder's logo and favicon files.
export function placeholders(
  site: SiteConfig,
  asOf: string,
  files: { logo: string; favicon: string },
): Record<string, string> {
  const [themeColorLight, themeColorDark] = site.palette.bg;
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
    jsonLd: jsonLd(site, asOf),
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
