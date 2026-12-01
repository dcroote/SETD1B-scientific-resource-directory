# SETD1B Scientific Resource Directory

## Open the interactive directory:

**<https://setd1b-scientific-resource-directory.cloud-woa45.workers.dev/>**

## About

A curated directory of SETD1B research from the
[SETD1B Research Foundation](https://setd1bresearch.org): papers, models,
datasets, reagents, references, tools, services and open needs, with where to
get each resource and the published evidence behind it.

The site is a single static page with no framework and no runtime
dependencies. Cloudflare Workers Static Assets serves the self-contained HTML
file built in `dist/`.

## Layout

| Path                                   | What it is                                                             |
| -------------------------------------- | ---------------------------------------------------------------------- |
| `index.html`                           | Page template, metadata and JSON-LD                                    |
| `src/types.ts`                         | Types for curated entries, evidence and normalized resources           |
| `src/data.ts`                          | The curated entries. One record per line keeps curation diffs readable |
| `src/catalog.ts`                       | Normalizes raw entries and indexes publications by PMID and DOI        |
| `src/app.ts`, `src/dom.ts`             | Directory events, tabs, filters and selection                          |
| `src/search.ts`, `src/presentation.ts` | Search indexing, highlighting and shared display labels                |
| `src/evidence.ts`                      | Evidence scores and application-level findings used across views       |
| `src/details.ts`, `src/comparison.ts`  | Resource detail and comparison views                                   |
| `src/theme.ts`, `src/main.ts`          | Browser entry points for the initial theme and directory               |
| `src/styles.css`                       | Styles, including light and dark themes                                |
| `scripts/build.ts`, `scripts/serve.ts` | Build the single-file release and serve a local preview                |
| `scripts/check-data.test.ts`           | Integrity checks on the data                                           |
| `scripts/directory.test.ts`            | Interaction tests for the built page and newly curated entries         |
| `scripts/search.test.ts`               | Query matching and highlighted text                                    |

## Working on it

Use Node `^22.22.2 || ^24.15.0 || >=26.0.0`. pnpm checks this range during
installation. With nvm, `nvm install` installs the latest Node 22 release.
If you use Corepack, `corepack enable` activates the pnpm version pinned in
`package.json`.

```sh
pnpm install
pnpm serve          # preview at http://localhost:5173
pnpm verify         # format check, lint, tests, typecheck and build
```

You can also run each check on its own.

```sh
pnpm format         # Prettier, write
pnpm lint           # ESLint (TypeScript), Stylelint (CSS), html-validate (HTML)
pnpm typecheck      # strict TypeScript checks for the site, scripts and tests
pnpm test           # run all tests, also available directly with node --test
pnpm check:data     # data checks alone
pnpm build          # dist/index.html, the self-contained page to publish
```

Node runs the TypeScript scripts and tests directly. The interaction tests build
the page in memory from current source. `pnpm build` checks the types, compiles
the browser entry points with esbuild, and inlines them and the stylesheet in
`dist/index.html`. Open that file directly or run `pnpm serve dist` to preview it.

Prettier skips `src/data.ts` to keep each curated record on one line. TypeScript,
ESLint and the data checks still cover it.

Each reagent declares its filter class in `rclass`. An entry with no cited papers
can omit `refs`. Put curated species on the entry
itself. The catalog derives species for clinical papers, models with an organism,
and antibodies with listed reactivity. Each evidence-of-use record requires an
explicit status of `verified`, `listed`, `partial`, `unchecked` or `abstract`.

pnpm will not install package versions published in the last 14 days
(`minimumReleaseAge` in `pnpm-workspace.yaml`), and Dependabot waits the same
period before proposing updates.

## Publishing

Cloudflare Workers Builds runs `pnpm verify` on each production build. When
the checks pass, Wrangler publishes `dist/` using [wrangler.jsonc](wrangler.jsonc).
GitHub Actions also checks pull requests, runs a Wrangler deployment dry run,
and attaches the built page to the CI run as `setd1b-directory`.

### One-time setup

Once this configuration is on `main`, create a Worker in the Cloudflare
dashboard and connect the `dcroote/SETD1B-scientific-resource-directory`
GitHub repository. Use the following build settings.

| Setting           | Value                                  |
| ----------------- | -------------------------------------- |
| Project name      | `setd1b-scientific-resource-directory` |
| Production branch | `main`                                 |
| Root directory    | Repository root                        |
| Build command     | `pnpm verify`                          |
| Deploy command    | `npx wrangler deploy`                  |
| Preview command   | `npx wrangler preview`                 |

Keep **Create new token** selected to let Cloudflare create its build token.
Enable preview builds if you want a Cloudflare preview URL for pull requests.
See the [Workers Builds configuration guide](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).
