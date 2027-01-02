# Repository Guidelines for Contributors and Coding Agents

## Local Quality Checks

Before pushing changes or opening a pull request, run the exact same quality checks enforced by `.github/workflows/code-quality-checks.yml`:

```bash
pnpm audit --audit-level=high
pnpm run format:check
pnpm run lint
pnpm run check
pnpm test
```

### What Each Command Verifies

- `pnpm audit --audit-level=high` — Checks dependencies for high or critical security advisories.
- `pnpm run format:check` — Verifies code formatting (`bun fmt --check` using `.prettierrc.mjs` and the Prettier Astro plugin) across the repository. Run `pnpm run format` to auto-format.
- `pnpm run lint` — Runs ESLint 9 (`eslint.config.mjs`) across `.ts`, `.tsx`, `.astro`, and `.mjs` files with `--max-warnings 0`. Run `pnpm run lint:fix` to apply safe autofixes.
- `pnpm run check` — Runs `astro check` for Astro and TypeScript type diagnostics.
- `pnpm test` — Runs the unit test suite with Bun (`bun test --parallel=4`).

### Additional Useful Commands

- `pnpm run build` — Runs `astro build` and `scripts/patch-sitemap-hreflang.mjs` to verify the full production build.
- `pnpm run dev` — Starts the local Astro development server.

## Conventions

- Keep ESLint warnings at zero (`--max-warnings 0`). Fix root causes rather than disabling core rules.
- Keep Prettier formatting rules in `.prettierrc.mjs` as the single source of truth for code formatting.
- Match the Node.js major version pinned in `.nvmrc`, the Bun version in `.bun-version`, and use `pnpm` as specified by `packageManager` in `package.json`.
