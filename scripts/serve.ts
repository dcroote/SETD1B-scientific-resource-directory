import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFile } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentFiles, buildPage } from "./build.ts";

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
  // From the repository root, build the published files from current source.
  const agentFiles: Record<string, string> =
    base === root ? buildAgentFiles() : {};
  const body =
    base === root && rel === "index.html"
      ? await buildPage()
      : (agentFiles[rel] ?? (await readFile(file)));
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
