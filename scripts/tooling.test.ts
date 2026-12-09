// End-to-end tests for scripts/build.ts and scripts/serve.ts.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { readdirSync, watch } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { get as httpGet, type IncomingMessage } from "node:http";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { DATA_FILE, LLMS_FILE } from "./agent-files.ts";
import { SITE_FILES } from "./build.ts";
import { createPreviewServer } from "./serve.ts";

const execFileAsync = promisify(execFile);
const root = resolve(fileURLToPath(new URL("../", import.meta.url)));

async function tempDir(t: TestContext, prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function startServer(
  t: TestContext,
  baseArg: string,
  scratchParent: string,
) {
  const { server, close } = createPreviewServer(baseArg, scratchParent);
  t.after(close);
  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", rejectListen);
      resolveListen();
    });
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    port: address.port,
    close,
  };
}

async function rawGet(port: number, path: string) {
  const res = await new Promise<IncomingMessage>((resolveReq, rejectReq) => {
    httpGet({ host: "127.0.0.1", port, path }, resolveReq).on(
      "error",
      rejectReq,
    );
  });
  return { status: res.statusCode ?? 0, body: await text(res) };
}

async function spawnServe(t: TestContext, scratch: string) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: "0",
    TMPDIR: scratch,
    TMP: scratch,
    TEMP: scratch,
  };
  delete env.HOST;

  const child = spawn(
    process.execPath,
    [...process.execArgv, join(root, "scripts/serve.ts")],
    { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill("SIGKILL");
    }
  });

  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });

  const url = await new Promise<string>((resolveUrl, rejectUrl) => {
    let stdout = "";
    const onExit = (code: number | null) =>
      rejectUrl(
        new Error(`serve.ts exited early (${String(code)}): ${stderr}`),
      );
    const onStdout = (chunk: string) => {
      stdout += chunk;
      const newline = stdout.indexOf("\n");
      if (newline !== -1) {
        child.stdout.off("data", onStdout);
        child.off("exit", onExit);
        child.off("error", rejectUrl);
        resolveUrl(stdout.slice(0, newline).trim());
      }
    };
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", onStdout);
    child.once("error", rejectUrl);
    child.once("exit", onExit);
  });

  return {
    child,
    url,
    stderr: () => stderr,
    stop(signal: NodeJS.Signals) {
      return new Promise<number | null>((resolveExit) => {
        child.once("exit", resolveExit);
        child.kill(signal);
      });
    },
  };
}

test("build.ts CLI writes site files to relative and absolute paths containing #, ?, and %", async (t) => {
  const tmp = await tempDir(t, "directory-build-test-");
  const absOut = join(tmp, "abs#draft?v=1&pct=100%20dir");
  const relOut = join(tmp, "rel#draft?v=1&pct=100%20dir");
  const relArg = relative(root, relOut);
  assert.equal(isAbsolute(relArg), false, relArg);

  await Promise.all(
    [
      { arg: absOut, expectedDir: absOut },
      { arg: relArg, expectedDir: relOut },
    ].map(async ({ arg, expectedDir }) => {
      const { stdout } = await execFileAsync(
        process.execPath,
        [...process.execArgv, join(root, "scripts/build.ts"), arg],
        { cwd: root },
      );
      const written = Object.fromEntries(
        await Promise.all(
          SITE_FILES.map(async (name) => {
            const file = join(expectedDir, name);
            const content = await readFile(file, "utf8");
            assert.ok(content.length > 0, `${name} is non-empty`);
            assert.ok(stdout.includes(file), `stdout mentions ${file}`);
            return [name, content] as const;
          }),
        ),
      );
      assert.ok(written["index.html"]?.includes("</html>"));
      JSON.parse(written[DATA_FILE] ?? "");
      assert.ok(written[LLMS_FILE]?.startsWith("# "));
    }),
  );
});

test("serve.ts serves a static directory while rejecting traversal, dotfiles, directories, and malformed URLs", async (t) => {
  const tmp = await tempDir(t, "directory-serve-test-");
  const siteDir = join(tmp, "site");
  const scratch = join(tmp, "scratch");
  await Promise.all(
    [
      scratch,
      ...["sub", ".git", "empty-dir"].map((dir) => join(siteDir, dir)),
    ].map((dir) => mkdir(dir, { recursive: true })),
  );
  await Promise.all(
    Object.entries({
      "../secret.txt": "top secret\n",
      "index.html": "<h1>ok</h1>\n",
      "hello.txt": "hello world\n",
      "sub/index.html": "<p>sub</p>\n",
      ".env": "SECRET=1\n",
      ".git/config": "[core]\n",
      "sub/.hidden": "hidden\n",
    }).map(([rel, body]) => writeFile(join(siteDir, rel), body)),
  );

  const { baseUrl, port } = await startServer(t, siteDir, scratch);

  const indexRes = await fetch(`${baseUrl}/`);
  assert.equal(indexRes.status, 200);
  assert.equal(
    indexRes.headers.get("content-type"),
    "text/html; charset=utf-8",
  );
  assert.equal(indexRes.headers.get("cache-control"), "no-store");
  assert.equal(await indexRes.text(), "<h1>ok</h1>\n");

  const fileRes = await fetch(`${baseUrl}/hello.txt?v=1`);
  assert.equal(fileRes.status, 200);
  assert.equal(
    fileRes.headers.get("content-type"),
    "text/plain; charset=utf-8",
  );
  assert.equal(await fileRes.text(), "hello world\n");

  const subRes = await fetch(`${baseUrl}/sub/`);
  assert.equal(subRes.status, 200);
  assert.equal(await subRes.text(), "<p>sub</p>\n");

  for (const traversal of [
    "/..%2fsecret.txt",
    "/%2e%2e%2fsecret.txt",
    "/sub/..%2f..%2fsecret.txt",
    "/sub%2f..%2f..",
  ]) {
    const res = await fetch(`${baseUrl}${traversal}`);
    assert.equal(res.status, 403, traversal);
  }

  const rawTraversal = await rawGet(port, "/../secret.txt");
  assert.equal(rawTraversal.status, 404);
  assert.equal(rawTraversal.body.includes("top secret"), false);

  for (const notFound of [
    "/.env",
    "/.git/config",
    "/sub/.hidden",
    "/%2eenv",
    "/sub%2f..",
    "/missing.txt",
    "/empty-dir",
    "/hello.txt/sub",
  ]) {
    const res = await fetch(`${baseUrl}${notFound}`);
    assert.equal(res.status, 404, notFound);
  }

  for (const badUrl of ["/%E0%A4%A", "/hello.txt%00.txt"]) {
    const res = await fetch(`${baseUrl}${badUrl}`);
    assert.equal(res.status, 400, badUrl);
  }

  assert.deepEqual(readdirSync(scratch), []);
});

test("serve.ts from the repo root builds lazily into a scratch dir, hides repo files, and cleans up on close", async (t) => {
  const scratch = await tempDir(t, "directory-preview-test-");
  const exitListenersBefore = process.listenerCount("exit");
  const { baseUrl, close } = await startServer(t, ".", scratch);

  // Rejected requests do not trigger a build or create a scratch directory.
  assert.equal((await fetch(`${baseUrl}/%E0%A4%A`)).status, 400);
  assert.equal((await fetch(`${baseUrl}/..%2fpackage.json`)).status, 403);
  assert.equal((await fetch(`${baseUrl}/.git/config`)).status, 404);
  assert.deepEqual(readdirSync(scratch), []);

  const indexRes = await fetch(`${baseUrl}/`);
  assert.equal(indexRes.status, 200);
  assert.equal(
    indexRes.headers.get("content-type"),
    "text/html; charset=utf-8",
  );
  assert.ok((await indexRes.text()).includes("</html>"));

  const created = readdirSync(scratch);
  assert.equal(created.length, 1);
  assert.match(created[0] ?? "", /^directory-preview-/);

  const [dataRes, llmsRes, pkgRes, gitRes, appRes] = await Promise.all([
    fetch(`${baseUrl}/${DATA_FILE}`),
    fetch(`${baseUrl}/${LLMS_FILE}`),
    fetch(`${baseUrl}/package.json`),
    fetch(`${baseUrl}/.git/config`),
    fetch(`${baseUrl}/src/app.ts`),
  ]);

  assert.equal(dataRes.status, 200);
  assert.equal(
    dataRes.headers.get("content-type"),
    "application/json; charset=utf-8",
  );
  JSON.parse(await dataRes.text());

  assert.equal(llmsRes.status, 200);
  assert.equal(
    llmsRes.headers.get("content-type"),
    "text/plain; charset=utf-8",
  );
  assert.ok((await llmsRes.text()).startsWith("# "));

  assert.equal(pkgRes.status, 404);
  assert.equal(gitRes.status, 404);
  assert.equal(appRes.status, 404);

  await close();
  assert.deepEqual(readdirSync(scratch), []);
  assert.equal(process.listenerCount("exit"), exitListenersBefore);
});

test("serve.ts CLI binds to 127.0.0.1 by default and removes its scratch dir on SIGINT and SIGTERM", async (t) => {
  const signals: { signal: NodeJS.Signals; expectedCode: number }[] = [
    { signal: "SIGINT", expectedCode: 130 },
    { signal: "SIGTERM", expectedCode: 143 },
  ];
  await Promise.all(
    signals.map(async ({ signal, expectedCode }) => {
      const scratch = await tempDir(t, `directory-cli-${signal}-`);
      const cli = await spawnServe(t, scratch);

      assert.match(cli.url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
      assert.deepEqual(readdirSync(scratch), []);

      const res = await fetch(cli.url);
      assert.equal(res.status, 200);
      assert.ok((await res.text()).includes("</html>"));
      assert.equal(readdirSync(scratch).length, 1);

      const exitCode = await cli.stop(signal);
      assert.equal(exitCode, expectedCode, cli.stderr());
      assert.deepEqual(readdirSync(scratch), []);
    }),
  );
});

test("serve.ts CLI stops an in-flight build before cleanup on SIGTERM", async (t) => {
  const scratch = await tempDir(t, "directory-cli-inflight-");
  const cli = await spawnServe(t, scratch);

  const watcher = watch(scratch);
  t.after(() => watcher.close());
  const scratchCreated = new Promise<void>((resolveCreated, rejectCreated) => {
    const cleanupWatch = () => {
      cli.child.off("exit", onEarlyExit);
      watcher.close();
    };
    const onEarlyExit = (code: number | null) => {
      cleanupWatch();
      rejectCreated(
        new Error(`serve.ts exited early (${String(code)}): ${cli.stderr()}`),
      );
    };
    cli.child.once("exit", onEarlyExit);
    watcher.on("change", () => {
      if (
        readdirSync(scratch).some((name) =>
          name.startsWith("directory-preview-"),
        )
      ) {
        cleanupWatch();
        resolveCreated();
      }
    });
    watcher.once("error", (err) => {
      cleanupWatch();
      rejectCreated(err);
    });
  });

  let requestSettled = false;
  const request = fetch(cli.url)
    .then((res) => {
      requestSettled = true;
      return res.body?.cancel();
    })
    .catch(() => {
      requestSettled = true;
    });

  await scratchCreated;
  assert.equal(
    requestSettled,
    false,
    "preview build should still be in flight",
  );

  const exitCode = await cli.stop("SIGTERM");
  await request;

  assert.equal(exitCode, 143, cli.stderr());
  assert.equal(cli.stderr(), "");
  assert.deepEqual(readdirSync(scratch), []);

  // Wait long enough for an orphaned scripts/build.ts child to finish and recreate scratch.
  await delay(1500);
  assert.deepEqual(readdirSync(scratch), []);
});
