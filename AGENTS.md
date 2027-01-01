# Sosaic

See README.md for the architecture, glossary and commands.

- Use the glossary terms (family tree, individual, family, life event) in code, API and UI. Renaming
  a term means renaming it everywhere.
- Domain model and GEDCOM parsing live in `packages/gedcom`; apps consume it, they never parse
  GEDCOM themselves. The parser only runs in Node.js: keep it out of the main entry point, which the
  web application loads, and export it from `@sosaic/gedcom/parser`.
- When `packages/gedcom` starts reading a GEDCOM tag, update its status in
  `docs/gedcom-support.md`. When implementing an item of its implementation priorities, remove the
  item and renumber the list.
- When implementing an item of `TODO.md`, tick its box.
- Everything is ESM: in `apps/api` and `packages/gedcom`, relative imports end in `.js`.
- Use Node.js from `.nvmrc` (`nvm use`) before running pnpm.
- Before finishing a change: `pnpm exec turbo run lint typecheck test build test:e2e` and
  `pnpm format:check`.
