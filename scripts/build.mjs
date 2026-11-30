// Builds dist/index.html: one self-contained page with the stylesheet and
// scripts from src/ inlined, the form the directory is published in.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFile(root + p, "utf8");

let html = await read("index.html");

const inline = async (pattern, file, wrap) => {
  if (!pattern.test(html)) {
    throw new Error(`index.html has no tag for ${file}`);
  }
  const body = (await read(file)).trimEnd();
  if (/<\/(script|style)/i.test(body)) {
    throw new Error(`${file} contains a closing </script> or </style> tag`);
  }
  // A function replacement, so "$&" and friends in the source stay literal.
  html = html.replace(pattern, () => wrap(body));
};

await inline(
  /<link rel="stylesheet" href="\.\/src\/styles\.css"\s*\/?>/,
  "src/styles.css",
  (b) => `<style>\n${b}\n</style>`,
);
await inline(
  /<script src="\.\/src\/data\.js"><\/script>/,
  "src/data.js",
  (b) => `<script>\n${b}\n</script>`,
);
await inline(
  /<script src="\.\/src\/app\.js"><\/script>/,
  "src/app.js",
  (b) => `<script>\n${b}\n</script>`,
);

await mkdir(root + "dist", { recursive: true });
await writeFile(root + "dist/index.html", html);
console.log(
  `dist/index.html written (${(Buffer.byteLength(html) / 1024).toFixed(1)} kB)`,
);
