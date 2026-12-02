import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { site, themeStorageKey } from "#content/config.ts";
import { createDirectoryData } from "#content/data/index.ts";
import type { SiteConfig } from "../src/types.ts";

const root = new URL("../", import.meta.url);
// The content folder this build uses. `#content/*` resolves to content/ unless Node runs
// with an import condition from package.json, such as --conditions=example.
const contentDir = new URL(".", import.meta.resolve("#content/config.ts"));

// Resolve the browser code's `#content/*` imports to the same folder as this script's.
const contentImports: Plugin = {
  name: "content-imports",
  setup(build) {
    build.onResolve({ filter: /^#content\// }, ({ path }) => ({
      path: fileURLToPath(new URL(path.slice("#content/".length), contentDir)),
    }));
  },
};

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

// The light and dark values of a light-dark() color token in the brand stylesheet.
function brandColor(css: string, token: string) {
  const m = css.match(
    new RegExp(
      `${token}:\\s*light-dark\\(\\s*([^,]+?)\\s*,\\s*([^)]+?)\\s*\\)`,
    ),
  );
  if (!m?.[1] || !m[2])
    throw new Error(`brand.css has no light-dark() value for ${token}`);
  return { light: m[1], dark: m[2] };
}

// The logo file, ready to sit inside the header link.
function logoSvg(svg: string) {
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

const faviconUri = (svg: string) =>
  "data:image/svg+xml," +
  svg
    .trim()
    .replace(/\s+/g, " ")
    .replace(/"/g, "'")
    .replace(/[%#<>]/g, encodeURIComponent);

function jsonLd(config: SiteConfig, asOf: string) {
  const modified = new Date(asOf);
  if (Number.isNaN(modified.getTime()))
    throw new Error(`asOf is not a date: ${asOf}`);
  const { condition } = config;
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: config.title,
    description: config.description,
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
      name: config.organization.name,
      url: config.organization.url,
    },
  };
  return JSON.stringify(data, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/\n/g, "\n      ");
}

// Replace each {{name}} in the template. Every placeholder must have a value.
function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined)
      throw new Error(`index.html uses an unknown placeholder {{${name}}}`);
    return value;
  });
}

const read = (path: string) => readFile(new URL(path, root), "utf8");
const readContent = (path: string) =>
  readFile(new URL(path, contentDir), "utf8");

// index.html with its placeholders filled, still linking its scripts and stylesheet.
export async function renderTemplate(): Promise<string> {
  const [template, brandCss, logo, favicon] = await Promise.all([
    read("index.html"),
    readContent("brand.css"),
    readContent("logo.svg"),
    readContent("favicon.svg"),
  ]);
  const themeColor = brandColor(brandCss, "--bg");
  return fill(template, {
    title: escapeHtml(site.title),
    description: escapeHtml(site.description),
    gene: escapeHtml(site.gene),
    organization: escapeHtml(site.organization.name),
    organizationUrl: escapeHtml(site.organization.url),
    pubmedUrl: escapeHtml(site.pubmedUrl),
    themeColorLight: escapeHtml(themeColor.light),
    themeColorDark: escapeHtml(themeColor.dark),
    favicon: escapeHtml(faviconUri(favicon)),
    logo: logoSvg(logo),
    jsonLd: jsonLd(site, createDirectoryData().asOf),
  });
}

export async function buildPage(): Promise<string> {
  const [template, brandCss, css, result] = await Promise.all([
    renderTemplate(),
    readContent("brand.css"),
    read("src/styles.css"),
    build({
      absWorkingDir: fileURLToPath(root),
      entryPoints: ["src/theme.ts", "src/main.ts"],
      bundle: true,
      platform: "browser",
      format: "iife",
      target: "es2022",
      charset: "utf8",
      outdir: "dist",
      write: false,
      legalComments: "none",
      define: { THEME_STORAGE_KEY: JSON.stringify(themeStorageKey) },
      plugins: [contentImports],
    }),
  ]);
  let html = template;
  function inline(
    marker: string | RegExp,
    tag: "script" | "style",
    contents: string,
  ) {
    if (/<\/(script|style)/i.test(contents))
      throw new Error(`Unexpected closing tag in ${tag} asset`);
    const next = html.replace(
      marker,
      () => `<${tag}>\n${contents.trimEnd()}\n</${tag}>`,
    );
    if (next === html)
      throw new Error(`Missing asset in index.html: ${marker}`);
    html = next;
  }
  inline(
    /<link rel="stylesheet" href="\.\/src\/styles\.css"\s*\/?>/,
    "style",
    brandCss.trimEnd() + "\n\n" + css,
  );
  for (const output of result.outputFiles) {
    const name = basename(output.path, ".js") + ".ts";
    inline(`<script src="./src/${name}"></script>`, "script", output.text);
  }
  return html;
}
// Usage: node scripts/build.ts [output folder, default dist]
if (import.meta.main) {
  const out = (process.argv[2] ?? "dist").replace(/\/*$/, "/");
  const html = await buildPage();
  await mkdir(new URL(out, root), { recursive: true });
  await writeFile(new URL(out + "index.html", root), html);
  console.log(
    `${out}index.html written (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`,
  );
}
