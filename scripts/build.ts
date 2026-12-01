import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = new URL("../", import.meta.url);

export async function buildPage(): Promise<string> {
  const [template, css, result] = await Promise.all([
    readFile(new URL("index.html", root), "utf8"),
    readFile(new URL("src/styles.css", root), "utf8"),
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
    css,
  );
  for (const output of result.outputFiles) {
    const name = basename(output.path, ".js") + ".ts";
    inline(`<script src="./src/${name}"></script>`, "script", output.text);
  }
  return html;
}
if (import.meta.main) {
  const html = await buildPage();
  await mkdir(new URL("dist/", root), { recursive: true });
  await writeFile(new URL("dist/index.html", root), html);
  console.log(
    `dist/index.html written (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`,
  );
}
