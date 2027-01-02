import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const distDir = new URL('../dist/', import.meta.url).pathname;

if (!existsSync(distDir)) {
  console.error('dist/ directory not found. Run `pnpm build` first.');
  process.exit(1);
}

const LOCALES = ['de', 'en', 'es', 'fr', 'it', 'ko', 'pt-BR'];
const VDOT_SLUGS = new Map([
  ['de', 'vdot-rechner'],
  ['en', 'vdot-calculator'],
  ['es', 'calculadora-vdot'],
  ['fr', 'calculateur-vdot'],
  ['it', 'calcolatore-vdot'],
  ['ko', 'vdot-calculator'],
  ['pt-BR', 'calculadora-vdot'],
]);
const RACE_AFFIX = new Map([
  ['de', { suffix: '-trainingspaces' }],
  ['en', { suffix: '-training-paces' }],
  ['es', { prefix: 'ritmos-' }],
  ['fr', { prefix: 'allures-' }],
  ['it', { suffix: '-ritmi-allenamento' }],
  ['ko', { suffix: '-training-paces' }],
  ['pt-BR', { suffix: '-ritmos-treino' }],
]);
const STATIC_LOCALE_SLUGS = new Set(['guides', 'plan', 'privacy']);

function walkHtml(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walkHtml(full);
    return full.endsWith('.html') ? [full] : [];
  });
}

function getCssLinks(file) {
  const html = readFileSync(file, 'utf8');
  return [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]);
}

function measureCss(links) {
  let raw = 0;
  let gz = 0;
  for (const href of links) {
    const buf = readFileSync(join(distDir, href));
    raw += buf.length;
    gz += gzipSync(buf).length;
  }
  return { raw, gz };
}

const htmlFiles = walkHtml(distDir);
const errors = [];

if (htmlFiles.length !== 401) {
  errors.push(`Expected 401 built HTML files, found ${htmlFiles.length}`);
}

const counts = { vdot: 0, race: 0, landing: 0 };
const samples = {};

for (const file of htmlFiles) {
  const rel = relative(distDir, file).replace(/\\/g, '/');
  const parts = rel.split('/');
  if (parts.length !== 3 || parts[2] !== 'index.html') continue;

  const [locale, slug] = parts;
  if (!LOCALES.includes(locale) || STATIC_LOCALE_SLUGS.has(slug)) continue;

  const links = getCssLinks(file);
  const affix = RACE_AFFIX.get(locale);
  const isVdot = VDOT_SLUGS.get(locale) === slug;
  const isRace =
    (affix.prefix && slug.startsWith(affix.prefix)) ||
    (affix.suffix && slug.endsWith(affix.suffix));

  if (isVdot) {
    counts.vdot += 1;
    samples.vdot ??= { links, ...measureCss(links) };
    if (!links.some((l) => l.includes('VdotPage.'))) {
      errors.push(`${rel}: missing VdotPage CSS`);
    }
    if (
      links.some(
        (l) => l.includes('LandingPage.') || l.includes('RaceInputPage.'),
      )
    ) {
      errors.push(
        `${rel}: unexpected cross-archetype CSS (${links.join(', ')})`,
      );
    }
  } else if (isRace) {
    counts.race += 1;
    samples.race ??= { links, ...measureCss(links) };
    if (!links.some((l) => l.includes('RaceInputPage.'))) {
      errors.push(`${rel}: missing RaceInputPage CSS`);
    }
    if (
      links.some((l) => l.includes('LandingPage.') || l.includes('VdotPage.'))
    ) {
      errors.push(
        `${rel}: unexpected cross-archetype CSS (${links.join(', ')})`,
      );
    }
  } else {
    counts.landing += 1;
    samples.landing ??= { links, ...measureCss(links) };
    if (!links.some((l) => l.includes('LandingPage.'))) {
      errors.push(`${rel}: missing LandingPage CSS`);
    }
    if (
      links.some((l) => l.includes('RaceInputPage.') || l.includes('VdotPage.'))
    ) {
      errors.push(
        `${rel}: unexpected cross-archetype CSS (${links.join(', ')})`,
      );
    }
  }
}

if (counts.vdot !== 7 || counts.race !== 259 || counts.landing !== 105) {
  errors.push(
    `Unexpected slug page counts: vdot=${counts.vdot}, race=${counts.race}, landing=${counts.landing}`,
  );
}

if (errors.length > 0) {
  console.error('Archetype CSS verification failed:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

const fmt = (bytes) => `${(bytes / 1024).toFixed(2)} KB`;
console.log(
  `Verified ${htmlFiles.length} HTML files (${counts.vdot} VDOT, ${counts.race} race, ${counts.landing} landing) with zero cross-archetype CSS links.`,
);
for (const [name, info] of Object.entries(samples)) {
  console.log(
    `  ${name}: ${info.links.length} stylesheets, ${fmt(info.raw)} raw (${fmt(info.gz)} gz)`,
  );
}
