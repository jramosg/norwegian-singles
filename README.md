# Norwegian Singles training planner

A browser-based training plan generator and pace calculator built around the Norwegian Singles (NS) method. Enter a recent race result and weekly training hours to compute sub-threshold paces, a repeatable weekly schedule, or a 15-week marathon build.

## What is Norwegian Singles?

The Norwegian Singles method centers on lactate threshold management. Instead of pushing intervals to failure, sessions stay below lactate threshold to keep recovery short and weekly volume consistent.

### Key principles

- Quality work accounts for 20-25% of weekly volume.
- Interval paces stay conservative so each workout ends with effort in reserve.
- Short 60-second recoveries between intervals keep lactate steady.
- Training runs in repeatable 6-week blocks with a week 6 test to recalibrate paces.

## Target distances

The planner sets weekly volume and interval structure from your race goal:

- 5K and 10K plans emphasize race-pace specificity and shorter intervals.
- Half marathon and marathon plans increase aerobic base volume and longer threshold blocks.

## Tech stack

- [Astro](https://astro.build/) for static site generation and islands architecture.
- [React](https://reactjs.org/) for form state and the interactive plan viewer.
- CSS variables with a mobile-first layout.
- Native Astro internationalization for English, Spanish, Korean, German, French, Italian, and Brazilian Portuguese.
- Training calculations live in `src/lib/` and UI components live in `src/components/`.

## Project structure

```text
/src
  ├── components/     # Astro & React components
  ├── i18n/           # Translation dictionaries and helpers
  ├── layouts/        # Page wrappers
  ├── lib/            # Core logic (VDOT, Paces, Plan Generation)
  ├── pages/          # Multilingual routes (/es, /en)
  ├── styles/         # Global & component styles
  └── types/          # TypeScript interfaces
```

Language pages are prerendered at `/en/`, `/es/`, `/ko/`, `/de/`, `/fr/`,
`/it/`, and `/pt-BR/`, with localized guides, race pages, and language
annotations in the HTML and sitemap. Explicit language URLs always keep
their language.

The root `/` uses a small inline script to select the last visited language,
then the first supported browser language, then English. This requires no
application server or language lookup request. Without JavaScript, `/`
redirects to English. The language-specific pages do not run this redirect.

`/llms.txt` provides a concise content map for agents, with links to the
calculator, training guides, and all supported languages. Missing pages and
discovery files return HTTP 404 rather than the language chooser's HTML.
There is no agent resource catalog because the site does not expose an API,
MCP server, or agent skill.

## Commands

Use the Node.js version in `.nvmrc` and pnpm version in `package.json`.
Formatting and tests also require the Bun version in `.bun-version`.

| Command | Action |
| :--- | :--- |
| `pnpm install` | Installs dependencies |
| `pnpm dev` | Starts local dev server at `localhost:4321` |
| `pnpm format` | Formats source files with Bun and the Prettier Astro plugin |
| `pnpm format:check` | Checks formatting |
| `pnpm check` | Runs Astro diagnostics |
| `pnpm test` | Runs the test suite with Bun |
| `pnpm test:watch` | Reruns tests when files change |
| `pnpm build` | Build your production site to `./dist/` |
| `pnpm preview` | Preview your build locally |
| `docker build .` | Build the production Docker image and validate nginx configuration (`nginx -t`) |

## Monetization

Amazon links are stored in `src/lib/affiliate.ts`. Generate them with Amazon
SiteStripe ("Obtener enlace"), selecting `jramosg-20` for both the store ID and
tracking ID. Open each generated short link and verify its product and
`tag=jramosg-20` before replacing a URL. All seven current links were verified
on Amazon.es on 2026-10-15.

Affiliate, support and TrueLabs clicks are recorded without cookies by Nginx. Inspect
them on the server with:

```shell
docker logs norwegian-singles 2>&1 | grep '^monetization '
```

Count outbound clicks by TrueLabs app and placement (home or plan) with

```shell
docker logs norwegian-singles 2>&1 | awk '/^monetization .* type=truelabs placement=(home|plan) / {print $4, $5}' | sort | uniq -c
```

These counts measure clicks only. They do not indicate beta signups.

Amazon Associates remains the source of truth for ordered items, dispatched
items, conversion rate, and commission income.

## Methodology details

- VDOT calculations use Jack Daniels' oxygen power formula.
- Short intervals run 3-4 minutes at 15K pace.
- Medium intervals run 6-8 minutes at half marathon pace.
- Long intervals run 10-12 minutes at approximately 30K pace.
- Automatic tapering adjusts volume for Race A (7-10 days) and Race B (3-4 days).

### Marathon workout format

The Marathon tab defaults to **Original distances**. **Timed adaptation**
uses James Copeland's marathon adaptation guidance in *NSM: Subthreshold
Running Kept Simple*, pp. 150–151.

- Use 3, 6, 10 and 12 minutes for the 1 km, 1.6 km, 3 km and 3.2 km
  repetitions. Standard workouts use the selected NSM or Bakken pace model.
- Use 15–18 minutes for repeated 5 km bouts at 1–2% faster than estimated
  current marathon speed. The planner starts with the estimated 5 km
  duration at the midpoint speed, rounds to the nearest minute and keeps it
  within that range.
- Keep week 13's 10 km at current marathon pace with 25 minutes easy on each
  side. Week 14 progresses through three 25–30 minute stages at 92%, 93%
  and 100% of current marathon speed, without recovery, and with 10 minutes
  easy on either side. The final Sunday uses 3 × 10 minutes at the runner's
  goal marathon pace with two-minute recoveries and 30 minutes easy on each
  side. The app has no goal-pace input, so it leaves those export targets
  open and uses current fitness for any required estimate.
- Keep distance for the 2 km workout. The planner uses the low end of the
  5 km time range for each single taper effort, keeping its Sub-T pace. If
  5 km at that pace takes less than 15 minutes, it rounds that time down
  to the nearest minute.
- Global warm-up and cool-down settings can override the easy segments.
  The weekly estimate includes those segments and race time. If the week
  exceeds the budget, the planner shortens only the 5 km and progressive
  work in whole minutes within their time ranges and shows any remaining
  overage.
