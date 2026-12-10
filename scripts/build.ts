import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { content } from "#content/index.ts";
import { createCatalog } from "../src/catalog.ts";
import { DATA_FILE, LLMS_FILE, agentFiles } from "./agent-files.ts";
import { fill, paletteCss, placeholders } from "./page.ts";

const root = resolve(import.meta.dirname, "..");
// The content folder this build uses. `#content/*` resolves to content/ unless Node runs
// with an import condition from package.json, such as --conditions=example.
const contentDir = dirname(
  fileURLToPath(import.meta.resolve("#content/index.ts")),
);

// Resolve the browser code's `#content/*` imports to the same folder as this script's.
const contentImports: Plugin = {
  name: "content-imports",
  setup(build) {
    build.onResolve({ filter: /^#content\// }, ({ path }) => ({
      path: join(contentDir, path.slice("#content/".length)),
    }));
  },
};

const read = (path: string) => readFile(join(root, path), "utf8");
const readContent = (path: string) => readFile(join(contentDir, path), "utf8");

// index.html with its placeholders filled, still linking its scripts and stylesheet.
export async function renderTemplate(): Promise<string> {
  const [template, logo, favicon] = await Promise.all([
    read("index.html"),
    readContent("logo.svg"),
    readContent("favicon.svg"),
  ]);
  const { site, data } = content;
  return fill(template, placeholders(site, data.asOf, { logo, favicon }));
}

export async function buildPage(): Promise<string> {
  const [template, css, result] = await Promise.all([
    renderTemplate(),
    read("src/styles.css"),
    build({
      absWorkingDir: root,
      entryPoints: ["src/theme.ts", "src/main.ts"],
      bundle: true,
      platform: "browser",
      format: "iife",
      target: "es2023",
      charset: "utf8",
      outdir: "dist",
      write: false,
      legalComments: "none",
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
    paletteCss(content.site.palette) + "\n" + css,
  );
  for (const output of result.outputFiles) {
    const name = basename(output.path, ".js") + ".ts";
    inline(`<script src="./src/${name}"></script>`, "script", output.text);
  }
  return html;
}
// The files the build writes, by their path in the output folder.
export const SITE_FILES = ["index.html", DATA_FILE, LLMS_FILE] as const;
export type SiteFile = (typeof SITE_FILES)[number];

async function buildSite(): Promise<Record<SiteFile, string>> {
  return {
    "index.html": await buildPage(),
    ...agentFiles(createCatalog(content)),
  };
}
// Usage: node scripts/build.ts [output folder, default dist | --ipc]
if (import.meta.main) {
  if (process.argv[2] === "--ipc") {
    const send = process.send?.bind(process);
    if (!send) throw new Error("--ipc requires an IPC channel");
    const files = await buildSite();
    await new Promise<void>((resolveSend, rejectSend) => {
      send(files, (err) => (err ? rejectSend(err) : resolveSend()));
    });
    process.disconnect();
  } else {
    const files = await buildSite();
    const outDir = resolve(root, process.argv[2] || "dist");
    await mkdir(outDir, { recursive: true });
    const entries = Object.entries(files).map(([name, text]) => ({
      file: join(outDir, name),
      text,
    }));
    await Promise.all(entries.map(({ file, text }) => writeFile(file, text)));
    for (const { file, text } of entries) {
      console.log(
        `${file} written (${(Buffer.byteLength(text) / 1024).toFixed(1)} kB)`,
      );
    }
  }
}
