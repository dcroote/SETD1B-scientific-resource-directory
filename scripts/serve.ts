import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { execFile } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { SITE_FILES } from "./build.ts";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const base = resolve(root, process.argv[2] ?? ".");
const port = Number(process.env.PORT) || 5173;
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};
// From the repository root, a request for a built file runs the build into a scratch folder
// first. The build runs in a fresh Node process: this one keeps the content/ and src/ modules
// it first imported, so building here would mix stale data with the freshly bundled page.
// Requests that arrive while a build runs share it.
const builtDir = await mkdtemp(join(tmpdir(), "directory-preview-"));
let building: Promise<unknown> | undefined;
function build() {
  building ??= promisify(execFile)(
    process.execPath,
    [...process.execArgv, join(root, "scripts/build.ts"), builtDir],
    { cwd: root },
  ).finally(() => {
    building = undefined;
  });
  return building;
}

async function serve(req: IncomingMessage, res: ServerResponse) {
  let path: string;
  try {
    path = decodeURIComponent(
      new URL(req.url ?? "/", "http://localhost").pathname,
    );
  } catch {
    res.writeHead(400).end("Invalid URL");
    return;
  }
  const file = resolve(
    base,
    "." + path + (path.endsWith("/") ? "index.html" : ""),
  );
  const rel = relative(base, file);
  if (rel === ".." || rel.startsWith(".." + sep)) {
    res.writeHead(403).end();
    return;
  }
  const built = base === root && SITE_FILES.find((name) => name === rel);
  if (built) await build();
  const body = await readFile(built ? join(builtDir, built) : file);
  res
    .writeHead(200, {
      "content-type": types[extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
    })
    .end(body);
}
createServer((req, res) => {
  serve(req, res).catch((error: unknown) => {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    ) {
      res.writeHead(404).end("Not found");
    } else {
      console.error(error);
      res.writeHead(500).end("Unable to serve the page");
    }
  });
}).listen(port, () => console.log(`http://localhost:${port}/`));
