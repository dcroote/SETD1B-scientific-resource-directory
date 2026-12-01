// Inline the local assets into the single page served by Cloudflare.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const scripts = ["src/data.js", "src/catalog.js", "src/app.js"];

export async function readPageSources() {
  const files = ["index.html", "src/styles.css", ...scripts];
  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        file,
        await readFile(new URL(file, root), "utf8"),
      ]),
    ),
  );
}

export function buildPage(sources) {
  let html = sources["index.html"];
  function inline(file, tag, pattern) {
    // A function replacement keeps "$&" and friends in the source literal.
    const result = html.replace(pattern, () => {
      const body = sources[file].trimEnd();
      if (/<\/(script|style)/i.test(body)) {
        throw new Error(`${file} contains a closing </script> or </style> tag`);
      }
      return `<${tag}>\n${body}\n</${tag}>`;
    });
    if (result === html) throw new Error(`index.html has no tag for ${file}`);
    html = result;
  }

  inline(
    "src/styles.css",
    "style",
    /<link rel="stylesheet" href="\.\/src\/styles\.css"\s*\/?>/,
  );
  for (const file of scripts) {
    inline(file, "script", `<script src="./${file}"></script>`);
  }
  return html;
}

if (import.meta.main) {
  const html = buildPage(await readPageSources());
  await mkdir(new URL("dist/", root), { recursive: true });
  await writeFile(new URL("dist/index.html", root), html);
  console.log(
    `dist/index.html written (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`,
  );
}
