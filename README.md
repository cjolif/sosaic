# <img src="apps/web/public/logo.svg" alt="" width="48" align="absmiddle"> Sosaic

Read and display GEDCOM genealogy files.

Upload a `.ged` file; the API parses it into a family tree and the web application lets you browse
individuals and navigate between parents, spouses and children, as a list or as a tree.

## Glossary

The same words are used in the code, the API and the UI.

| Term                  | Meaning                                                                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GEDCOM file           | A genealogy file in the GEDCOM format (5.5.1, most of 7.0 reads fine).                                                                                                                               |
| Family tree           | Everything read from a GEDCOM file: its header, individuals, families, sources and repositories.                                                                                                     |
| Individual            | A person (GEDCOM `INDI` record).                                                                                                                                                                     |
| Family                | A couple and their children (GEDCOM `FAM` record).                                                                                                                                                   |
| Filiation             | How a child relates to the parents of a family: birth, adopted, foster, sealing, other or unknown.                                                                                                   |
| Filiation status      | How sure a filiation is: challenged, disproven or proven. Disproven filiations are ignored by Sosa numbers, lines of descent and descendants.                                                        |
| Life event            | What happened to an individual or family, with its date, place and description: birth, baptism, death, burial, marriage, and facts such as occupation or residence.                                  |
| Source                | A book, register, census… that information comes from (GEDCOM `SOUR` record).                                                                                                                        |
| Source citation       | Refers to the source of an individual, family or life event, and where to look in it.                                                                                                                |
| Citation quality      | How reliable a source is for what it is cited for: unreliable, questionable, secondary or primary evidence.                                                                                          |
| Repository            | An archive or library holding sources (GEDCOM `REPO` record).                                                                                                                                        |
| Event date            | When a life event happened, as written in the GEDCOM file and interpreted: exact, approximate, range or period.                                                                                      |
| Generation            | Rank of an individual in the family tree, 1 being the youngest. Spouses share a generation.                                                                                                          |
| GEDCOM structure      | One GEDCOM line with its subordinate lines. Internal to `@sosaic/gedcom`.                                                                                                                            |
| Sosa number           | Ahnentafel number of an ancestor of the Sosa root: root = 1, father of n = 2n, mother of n = 2n + 1. Only birth parents are numbered; an ancestor reached through several lines has several numbers. |
| Sosa root             | The individual whose ancestors are numbered. By default the one born most recently.                                                                                                                  |
| Pedigree collapse     | The Sosa root descending from the same ancestor through several lines, e.g. when cousins marry.                                                                                                      |
| Path to the Sosa root | The lines of descent linking an individual to the Sosa root, through their nearest common ancestors unless one descends from the other.                                                              |
| Meeting point         | An ancestor where lines of descent of the Sosa root meet: at least two of their children are ancestors of the root.                                                                                  |

## Architecture

```
apps/
  api/      NestJS REST API: POST /api/family-trees/parse, GET /api/health
  web/      React single-page application (Vite)
packages/
  gedcom/   GEDCOM parsing and family tree domain model, shared by api and web
```

- `@sosaic/gedcom` builds on the [`gedcom`](https://github.com/tmcw/gedcom) library for the GEDCOM
  syntax (lines, nesting, `CONT`/`CONC`) and maps its output to the family tree domain model.
- The API is stateless: uploaded files are parsed in memory and never stored.
- The web application imports only the domain model from `@sosaic/gedcom`. Parsing happens in the
  API, through `@sosaic/gedcom/parser`, which only runs in Node.js.

## Stack

Mainstream, well-maintained tools, one per concern.

| Concern            | Choice                                                            |
| ------------------ | ----------------------------------------------------------------- |
| Runtime            | Node.js 26 (LTS), pinned in `.nvmrc`                              |
| Package manager    | pnpm workspaces, Turborepo                                        |
| Language           | TypeScript 6.0, strict (typescript-eslint does not support 7 yet) |
| API                | NestJS 12, Pino logging (`nestjs-pino`), Zod for configuration    |
| Web                | React 19, Vite, SWR, CSS Modules                                  |
| Tests              | Vitest everywhere, Testing Library, Supertest, Playwright         |
| Lint / format      | ESLint (strict type-checked), Prettier                            |
| Commits            | Conventional Commits, enforced by commitlint + Husky              |
| Dependency updates | Renovate                                                          |
| Delivery           | Docker images (NGINX serves the web application), GitHub Actions  |

### Module system

Everything is ESM. NestJS 12 ships its packages as ESM and Vite requires ESM, so a single module
system keeps the workspace consistent. In the API this means relative imports carry a `.js`
extension, and circular imports between Nest providers must go through `forwardRef`.

## Getting started

```sh
nvm install          # Node.js version from .nvmrc
npm install --global pnpm@12.21.0   # Node.js 26 no longer bundles corepack
pnpm install
pnpm dev             # API on http://localhost:3000, web on http://localhost:5173
```

Open the web application and load `packages/gedcom/fixtures/sample.ged` to try it, or
`packages/gedcom/fixtures/generations.ged` for a family tree of six generations, or
`packages/gedcom/fixtures/pedigree-collapse.ged`, whose Sosa root has parents who are second cousins.

### Tree

The tree shows one column per generation, the youngest on the left. An individual appears once: when
an ancestor is reached through paths of different lengths, the longest one sets the generation and
a dashed line marks the generations skipped by the shorter one.

Individuals whose sources are rated take the color of their best evidence, including the sources of
their life events: red for unreliable, orange for questionable, pale green for secondary and green for
primary. The others have the color of their generation.

Links are thicker, and orange for a challenged filiation or red for a disproven one. All the ancestors
above such a link have a pattern of crossed lines, light for a challenged filiation and heavy for a
disproven one. An ancestor of the Sosa root through several lines is only as doubtful as the surest one.
`D` hides the ancestors with a pattern, and shows them again.

Selecting an individual highlights in blue the link to their parents and their path to the Sosa
root. Individuals without common ancestor with the root, such as the spouse of an uncle, have no
path.

`M` keeps only the meeting points of the Sosa root, with a double border, and the lines linking them
to the root: ancestors reached through a single line are hidden.

| Key or mouse                     | Action                                                |
| -------------------------------- | ----------------------------------------------------- |
| `←` `→`                          | Move by one generation                                |
| `↑` `↓`                          | Scroll                                                |
| `+` `-`, Ctrl/Cmd + mouse wheel  | Zoom in and out                                       |
| `0`                              | Fit the family tree in the window                     |
| Click outside of the individuals | Unselect                                              |
| Ctrl/Cmd + click                 | Show only an individual and their descendants         |
| `M`                              | Show where the lines of descent of the Sosa root meet |
| `D`                              | Hide or show the ancestors with a pattern             |
| `Esc`                            | Show everyone again                                   |

If the default ports are taken:

```sh
(cd apps/api && PORT=3001 pnpm dev)
(cd apps/web && API_URL=http://localhost:3001 pnpm dev --port 5174)
```

### Scripts

Run from the repository root; Turborepo runs them in every package, in dependency order, with
caching.

| Script           | Purpose                                                  |
| ---------------- | -------------------------------------------------------- |
| `pnpm dev`       | Start all applications in watch mode                     |
| `pnpm build`     | Build all packages                                       |
| `pnpm test`      | Run tests with coverage thresholds                       |
| `pnpm test:e2e`  | Check that the built web application starts in a browser |
| `pnpm lint`      | ESLint                                                   |
| `pnpm typecheck` | TypeScript type checking                                 |
| `pnpm format`    | Format with Prettier (`format:check` CI)                 |

`pnpm test:e2e` needs a browser, to download once and again when Playwright is updated:

```sh
pnpm --filter @sosaic/web exec playwright install chromium
```

### API configuration

Environment variables, validated at startup:

| Variable           | Default       | Description                                       |
| ------------------ | ------------- | ------------------------------------------------- |
| `PORT`             | `3000`        | HTTP port                                         |
| `NODE_ENV`         | `development` | `development` enables pretty logs                 |
| `LOG_LEVEL`        | `info`        | Pino level (`fatal` … `trace`, `silent`)          |
| `MAX_UPLOAD_BYTES` | `20971520`    | Largest accepted GEDCOM file (keep NGINX in line) |

The web dev server reads `API_URL` (default `http://localhost:3000`) for its `/api` proxy.

### Docker

```sh
docker compose up --build   # http://localhost:8080
```

## Contributing

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/); the
  `commit-msg` hook checks them, and the `pre-commit` hook lints and formats staged files.
- CI runs formatting, lint, type checking, tests, build, `pnpm audit` and the Docker builds on
  every pull request. The Docker builds are skipped when only Markdown files change.
- Dependencies are installed only once published for a day (`minimumReleaseAge`), to limit
  exposure to compromised releases.

## Known limitations

- Files must be UTF-8 (or ASCII). ANSEL-encoded GEDCOM files will show garbled accented characters.
- Dual years (`11 FEB 1750/51`), date phrases and calendars other than the Gregorian one are
  displayed as written in the file, but not interpreted.
- Only some life events are read: births, baptisms, christenings, deaths, burials, occupations,
  residences and marriages. Other events and multimedia are ignored.

[GEDCOM support](docs/gedcom-support.md) lists every GEDCOM tag with its support status, and the
implementation priorities.

## License

[MIT](LICENSE)
