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

| Path                          | What it is                                                               |
| ----------------------------- | ------------------------------------------------------------------------ |
| `index.html`                  | Page markup, metadata and JSON-LD; loads the files below                 |
| `src/data.js`                 | The curated entries. One record per line keeps curation diffs readable   |
| `src/catalog.js`              | Normalizes the entries and builds the catalog and citation index (`INV`) |
| `src/app.js`                  | Search, filters, tabs, drawers and comparison                            |
| `src/styles.css`              | Styles, including light and dark themes                                  |
| `scripts/build.mjs`           | Inlines `src/` into `dist/index.html`                                    |
| `scripts/check-data.test.mjs` | Integrity checks on the data                                             |
| `scripts/directory.test.mjs`  | Tests for the built page, filters, tab navigation and resource details   |

## Working on it

Use Node `^22.22.2 || ^24.15.0 || >=26.0.0`. pnpm checks this range during
installation. With nvm, `nvm install` installs the latest Node 22 release.
If you use Corepack, `corepack enable` activates the pnpm version pinned in
`package.json`.

```sh
pnpm install
pnpm serve          # preview at http://localhost:5173
pnpm verify         # format check, lint, tests and build
```

Individual steps:

```sh
pnpm format         # Prettier, write
pnpm lint           # ESLint (JS), Stylelint (CSS), html-validate (HTML)
pnpm test           # run all tests, also available directly with node --test
pnpm check:data     # data checks alone
pnpm build          # dist/index.html, the self-contained page to publish
```

The interaction tests build the page in memory from current source.
Run `pnpm build` to write the publishable page to `dist/`.

`src/data.js` is excluded from Prettier on purpose: Prettier would spread each
record over many lines. ESLint and the data checks still cover it.

An entry with no cited papers can omit `refs`. Put curated species on the entry
itself. The catalog derives species for clinical papers, models with an organism,
and antibodies with listed reactivity.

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
