import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { type ChildProcess, fork } from "node:child_process";
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { SITE_FILES, type SiteFile } from "./build.ts";

const root = resolve(import.meta.dirname, "..");
const NOT_FOUND = new Set<unknown>(["ENOENT", "ENOTDIR", "EISDIR"]);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function isSiteFile(rel: string): rel is SiteFile {
  return SITE_FILES.some((file) => file === rel);
}

function isSiteBundle(value: unknown): value is Record<SiteFile, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    SITE_FILES.every((name) => typeof Reflect.get(value, name) === "string")
  );
}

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

export function createPreviewServer(baseArg = "."): {
  server: Server;
  close: () => Promise<void>;
} {
  const base = resolve(root, baseArg);
  // From the repository root, requests are built in memory via a forked Node process so
  // edits take effect on reload, ESM caching cannot serve stale data, and repo files are
  // never exposed. Concurrent requests share an in-flight build.
  let activeBuild: ChildProcess | undefined;
  let building: Promise<Record<SiteFile, string>> | undefined;
  let closing: Promise<void> | undefined;

  function build(): Promise<Record<SiteFile, string>> {
    if (closing) return Promise.reject(new Error("Preview server is closing"));
    building ??= new Promise<Record<SiteFile, string>>(
      (resolveBuild, rejectBuild) => {
        const child = fork(join(root, "scripts/build.ts"), ["--ipc"], {
          cwd: root,
          stdio: ["ignore", "ignore", "pipe", "ipc"],
        });
        activeBuild = child;
        let files: Record<SiteFile, string> | undefined;
        let stderr = "";
        let settled = false;

        function finish(callback: () => void) {
          if (settled) return;
          settled = true;
          activeBuild = undefined;
          building = undefined;
          callback();
        }

        child.stderr?.setEncoding("utf8");
        child.stderr?.on("data", (chunk: string) => {
          stderr += chunk;
        });
        child.on("message", (message: unknown) => {
          if (isSiteBundle(message)) files = message;
        });
        child.once("error", (error) => {
          finish(() => rejectBuild(error));
        });
        child.once("close", (code, signal) => {
          finish(() => {
            if (code === 0 && files) {
              resolveBuild(files);
            } else {
              const detail =
                stderr.trim() ||
                (signal
                  ? `terminated by ${signal}`
                  : code !== 0
                    ? `exited with code ${String(code)}`
                    : "did not send site files");
              rejectBuild(new Error(`Preview build failed: ${detail}`));
            }
          });
        });
      },
    );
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
    let body: string | Buffer;
    if (base === root) {
      if (!isSiteFile(rel)) {
        res.writeHead(404).end("Not found");
        return;
      }
      const files = await build();
      body = files[rel];
    } else {
      body = await readFile(join(base, rel));
    }
    if (closing) {
      res.destroy();
      return;
    }
    res
      .writeHead(200, {
        "content-type": types[extname(rel)] ?? "application/octet-stream",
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
        activeBuild = undefined;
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
    void close()
      .catch(() => {})
      .finally(() => process.exit(code));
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
