import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { type ChildProcess, execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const NOT_FOUND = new Set<unknown>(["ENOENT", "ENOTDIR", "EISDIR"]);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function decodePath(rawUrl: string | undefined): string | null {
  try {
    const path = decodeURIComponent(
      new URL(rawUrl ?? "/", "http://localhost").pathname,
    );
    return path.includes("\0") ? null : path;
  } catch {
    return null;
  }
}

export function createPreviewServer(
  baseArg = ".",
  scratchParent = tmpdir(),
): { server: Server; close: () => Promise<void> } {
  const base = resolve(root, baseArg);
  // From the repository root, requests are served from a scratch build folder so edits take
  // effect on reload and repo files are never exposed. Each build runs in a fresh Node
  // process so ESM caching of content/ and src/ cannot serve stale data. Concurrent requests
  // share an in-flight build.
  let builtDir: string | undefined;
  let activeBuild: ChildProcess | undefined;
  let building: Promise<string> | undefined;
  let closing: Promise<void> | undefined;

  function cleanup() {
    process.off("exit", cleanup);
    activeBuild?.kill("SIGTERM");
    activeBuild = undefined;
    if (!builtDir) return;
    rmSync(builtDir, { recursive: true, force: true });
    builtDir = undefined;
  }

  function build(): Promise<string> {
    if (closing) return Promise.reject(new Error("Preview server is closing"));
    if (!builtDir) {
      builtDir = mkdtempSync(join(scratchParent, "directory-preview-"));
      process.on("exit", cleanup);
    }
    const dir = builtDir;
    building ??= new Promise<string>((resolveBuild, rejectBuild) => {
      activeBuild = execFile(
        process.execPath,
        [...process.execArgv, join(root, "scripts/build.ts"), dir],
        { cwd: root },
        (error) => {
          activeBuild = undefined;
          building = undefined;
          if (error) {
            rejectBuild(
              error instanceof Error ? error : new Error(error.message),
            );
          } else {
            resolveBuild(dir);
          }
        },
      );
    });
    return building;
  }

  async function serve(req: IncomingMessage, res: ServerResponse) {
    const path = decodePath(req.url);
    if (!path) {
      res.writeHead(400).end("Invalid URL");
      return;
    }
    const candidate = resolve(
      base,
      "." + path + (path.endsWith("/") ? "index.html" : ""),
    );
    const rel = relative(base, candidate);
    if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (!rel || rel.split(sep).some((s) => s.startsWith("."))) {
      res.writeHead(404).end("Not found");
      return;
    }
    const dir = base === root ? await build() : base;
    if (closing) return;
    const file = join(dir, rel);
    const body = await readFile(file);
    if (closing) return;
    res
      .writeHead(200, {
        "content-type": types[extname(file)] ?? "application/octet-stream",
        "cache-control": "no-store",
      })
      .end(body);
  }

  const server = createServer((req, res) => {
    serve(req, res).catch((error: unknown) => {
      if (closing) {
        res.destroy();
        return;
      }
      if (
        error instanceof Error &&
        "code" in error &&
        NOT_FOUND.has(error.code)
      ) {
        res.writeHead(404).end("Not found");
      } else {
        console.error(error);
        res.writeHead(500).end("Unable to serve the page");
      }
    });
  });

  function close(): Promise<void> {
    closing ??= (async () => {
      const buildDone = building?.catch(() => {});
      activeBuild?.kill("SIGTERM");
      const serverClose = server.listening
        ? new Promise<void>((resolveClose, rejectClose) => {
            server.close((err) => (err ? rejectClose(err) : resolveClose()));
            server.closeAllConnections();
          })
        : Promise.resolve();
      try {
        await serverClose;
      } finally {
        await buildDone;
        cleanup();
      }
    })();
    return closing;
  }

  return { server, close };
}

if (import.meta.main) {
  const host = process.env.HOST?.trim() || "127.0.0.1";
  const port = process.env.PORT?.trim() ? Number(process.env.PORT) : 5173;
  const { server, close } = createPreviewServer(process.argv[2]);
  let shuttingDown = false;
  function shutdown(code: number) {
    if (shuttingDown) return;
    shuttingDown = true;
    void close().finally(() => process.exit(code));
  }
  process.on("SIGINT", () => shutdown(130));
  process.on("SIGTERM", () => shutdown(143));
  server.listen(port, host, () => {
    const addr = server.address();
    const boundPort = typeof addr === "object" && addr ? addr.port : port;
    const displayHost = host.includes(":") ? `[${host}]` : host;
    console.log(`http://${displayHost}:${boundPort}/`);
  });
}
