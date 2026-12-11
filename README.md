# SETD1B Scientific Resource Directory

## Open the interactive directory:

**<https://setd1b-scientific-resource-directory.cloud-woa45.workers.dev/>**

## About

A curated directory of SETD1B research from the
[SETD1B Research Foundation](https://setd1bresearch.org): papers, cell lines,
organisms, datasets, reagents, tools, patient resources and open needs, with where to
get each resource and the published evidence behind it.

The site is a single static page with no framework and no runtime
dependencies. Cloudflare Workers Static Assets serves the self-contained HTML
file built in `dist/`.

## Layout

Everything specific to SETD1B lives in `content/`. The rest is the directory
itself and names no gene, so another directory can reuse it by replacing
`content/`. At runtime, the page, the build and the tests read a content folder
only through its `index.ts`, which exports the site settings, taxonomy and data
as one `content` object; `createCatalog(content)` hands them to the rest of the
code. (`src/types.ts` also imports `#content/taxonomy.ts` as a type so
TypeScript can check literal taxonomy ids in each record.)
They import it through the `#content/*` alias in `package.json`, which points at `content/` by default and at
`examples/content/` under Node's `--conditions=example`. CI tests and builds
that example as a second directory, with its own taxonomy and the made-up gene
EXMPL1, so code that assumes SETD1B content fails there.

| Path                                                      | What it is                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------- |
| `content/index.ts`                                        | The `content` object: site settings, taxonomy and data together       |
| `content/config.ts`                                       | Gene, title, organization, condition, scope note and brand palette    |
| `content/taxonomy.ts`                                     | Research areas, paper groups and reagent classes                      |
| `content/data/`                                           | The curated entries, one file per kind of record, and `asOf`          |
| `content/data/places.ts`                                  | Institutions and collaborations for the map above the search box      |
| `content/logo.svg`, `favicon.svg`                         | Header logo and browser-tab icon                                      |
| `examples/content/`                                       | A second, minimal directory: a starting point and a CI check          |
| `index.html`                                              | Page template; the build fills its `{{placeholders}}` from `content`  |
| `src/types.ts`                                            | Types for curated entries, content, normalized resources and config   |
| `src/catalog.ts`                                          | Normalizes raw entries and indexes publications by PMID and DOI       |
| `src/app.ts`, `src/drawer.ts`                             | Directory events, tabs, filters, selection, detail drawer and sheet   |
| `src/dom.ts`, `src/html.ts`                               | DOM lookup helpers and safe HTML template rendering                   |
| `src/facets.ts`, `src/sorting.ts`                         | Facet definitions, row filtering and table/mobile sorting             |
| `src/table.ts`, `src/ui.ts`                               | Table, tab, facet, tray and shared UI fragment renderers              |
| `src/search.ts`, `src/presentation.ts`                    | Search indexing, highlighting and shared display labels               |
| `src/evidence.ts`                                         | Evidence scores and application-level findings used across views      |
| `src/details.ts`, `src/comparison.ts`                     | Resource detail and comparison views                                  |
| `src/map.ts`, `src/world.ts`                              | Map of institutions and collaborations; projected world land outline  |
| `src/theme.ts`, `src/main.ts`                             | Browser entry points for the initial theme and directory              |
| `src/storage.ts`                                          | Browser storage keys and safe accessors for the theme and sort        |
| `src/styles.css`                                          | Layout and component styles, including light and dark themes          |
| `scripts/build.ts`, `scripts/serve.ts`                    | Build the single-file release and serve a local preview               |
| `scripts/page.ts`                                         | The template's placeholder values: metadata, JSON-LD and palette      |
| `scripts/agent-files.ts`                                  | `data.json` and `llms.txt`: the records for AI agents and scripts     |
| `scripts/fixtures.ts`, `scripts/dom-harness.ts`           | Fixture builders and JSDOM test harness shared across tests           |
| `scripts/check-data.test.ts`                              | Integrity checks on any directory's data                              |
| `scripts/directory.test.ts`, `directory-controls.test.ts` | Interaction tests for the built page, filters, sort, drawer and sheet |
| `scripts/*.test.ts`                                       | Unit and tooling tests for catalog, evidence, search, views and CLI   |
| `scripts/content-boundary.test.ts`                        | Fails if `index.html`, `src/` or `scripts/` names the gene            |

## Working on it

Use Node `^22.22.2 || ^24.15.0 || >=26.0.0`. pnpm checks this range during
installation. With nvm, `nvm install` installs the latest Node 22 release.
If you use Corepack, `corepack enable` activates the pnpm version pinned in
`package.json`.

```sh
pnpm install
pnpm serve          # preview at http://localhost:5173
pnpm verify         # format check, lint, tests, typecheck and build, for both directories
```

You can also run each check on its own.

```sh
pnpm format         # Prettier, write
pnpm lint           # ESLint (TypeScript), Stylelint (CSS), html-validate (HTML)
pnpm typecheck      # strict TypeScript checks for the site, scripts and tests
pnpm test           # run all tests, also available directly with node --test
pnpm check:data     # data checks alone
pnpm build          # dist/index.html, the self-contained page to publish
pnpm test:example   # the tests, run against examples/content/
pnpm build:example  # dist-example/index.html, built from examples/content/
pnpm serve:example  # preview the example directory
```

Tests that exercise particular records or filter options add them with
`scripts/fixtures.ts` rather than relying on what a directory has curated.

Node runs the TypeScript scripts and tests directly. The interaction tests build
the page in memory from current source. `pnpm build` checks the types, fills the
template from `content/`, compiles the browser entry points with esbuild, and
inlines them, the logo and the stylesheets in `dist/index.html`. The page's
JSON-LD `dateModified` comes from `asOf`, and its color tokens and `theme-color`
from `palette` in `content/config.ts`. Open that file directly or run `pnpm serve dist` to preview it.

The build also writes `dist/data.json` and `dist/llms.txt`, linked from the page,
for AI agents and scripts, which read the page's text but do not run its
JavaScript. `data.json` holds every record with labels for its ids, its cited
papers and the evidence the page shows. `llms.txt` is a short Markdown summary
with one line per record. Both come from the same catalog and evidence code as
the page, so rules about what a record means belong in `src/`, not in
`scripts/agent-files.ts`. `pnpm serve` serves both from current source.

The map above the search box shows the institutions in `places`, with arcs between
two places whose authors published a paper together (`collaborations`). Place only records
that clearly come from one institution: papers by their authors' institution, models and
reagents by the lab that holds them, and patient resources by the clinic or lab that runs
them. A directory without `places` shows no map.

Prettier skips `content/data/` and `examples/content/data/` to keep each curated record
on one line. TypeScript, ESLint and the data checks still cover them.

When entry data changes, set `asOf` in `content/data/index.ts` to the time of
the change (UTC).

Each research area, paper group and reagent class used in the data must be listed
in `content/taxonomy.ts`; TypeScript rejects any other id.
`antibody` is reserved as a reagent class: the Reagent type filter lists
antibodies under it. Each reagent declares
its filter class in `rclass`. An entry with no cited papers
can omit `refs`. Put curated species on the entry
itself; cell lines and organisms must have it. The catalog derives species for
clinical papers and antibodies with listed reactivity.

Record types follow the categories journals' key resources tables and RRIDs
use. A `cell-line` covers cells and the cultures grown from them, including
organoids; an `organism` is an animal strain or line. A tool's `kind` is
`database` or `software`. A way to reach, find or diagnose people with the
condition, such as a family registry, a matchmaking site, an expert to consult,
an advocacy group or a clinical test, is a `patient` resource, listed under
Patients. Each id starts with its type's prefix: `p` for papers, then `c-`,
`o-`, `d-`, `a-`, `rg-`, `t-`, `pt-` and `g-`. Each evidence-of-use record requires an
explicit status of `verified`, `listed`, `partial`, `unchecked`, `abstract` or
`excluded`. Excluded citations remain visible with the reason in `note`, but
do not count as evidence of use.

Use the primary `url` for the most useful access point. Listed resources can
also supply labeled `links` to files or companion data from the same experiment. An antibody's `url`
is its vendor product page, and its `rrid` is its ID in the Antibody Registry, such as `AB_1850180`.

pnpm will not install package versions published in the last 14 days
(`minimumReleaseAge` in `pnpm-workspace.yaml`), and Dependabot waits the same
period before proposing updates.

## Publishing

Cloudflare Workers Builds runs `pnpm verify` on each production build. When
the checks pass, Wrangler publishes `dist/` using [wrangler.jsonc](wrangler.jsonc).
GitHub Actions also checks pull requests, runs a Wrangler deployment dry run,
and attaches the built page to the CI run as `directory-site`.
A separate check requires pull request titles to follow
[Conventional Commits](https://www.conventionalcommits.org/) (`fix: …`,
`feat: …`, `docs: …`, `ci: …` and so on), because squash merges use the title
as the commit message.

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

## License

[MIT](LICENSE)
