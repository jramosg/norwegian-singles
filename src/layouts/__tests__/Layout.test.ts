import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const layoutSource = readFileSync(
  new URL('../Layout.astro', import.meta.url),
  'utf8',
);

const headMatch = layoutSource.match(/<head>([\s\S]*?)<\/head>/);
if (!headMatch) {
  throw new Error('Layout.astro <head> block is missing.');
}
const headHtml = headMatch[1];

function extractFontPreloadLinks(html: string) {
  const linkTags = html.match(/<link\b[^>]*>/g) ?? [];
  return linkTags.filter((tag) => /\brel="preload"/.test(tag));
}

describe('Layout critical Latin webfont preloads', () => {
  it('imports both base Latin woff2 font assets via Vite ?url imports', () => {
    const schibstedImport = layoutSource.match(
      /import\s+(\w+)\s+from\s+['"]@fontsource-variable\/schibsted-grotesk\/files\/schibsted-grotesk-latin-wght-normal\.woff2\?url['"];/,
    );
    const sourceSerifImport = layoutSource.match(
      /import\s+(\w+)\s+from\s+['"]@fontsource-variable\/source-serif-4\/files\/source-serif-4-latin-(opsz|wght)-normal\.woff2\?url['"];/,
    );

    expect(schibstedImport).not.toBeNull();
    expect(sourceSerifImport).not.toBeNull();

    const schibstedFile = new URL(
      '../../../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2',
      import.meta.url,
    );
    const sourceSerifAxis = sourceSerifImport![2];
    const sourceSerifFile = new URL(
      `../../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-${sourceSerifAxis}-normal.woff2`,
      import.meta.url,
    );

    expect(existsSync(schibstedFile)).toBe(true);
    expect(existsSync(sourceSerifFile)).toBe(true);
  });

  it('emits preload links with as="font", type="font/woff2", and crossorigin for both fonts', () => {
    const schibstedVar = layoutSource.match(
      /import\s+(\w+)\s+from\s+['"]@fontsource-variable\/schibsted-grotesk\/files\/schibsted-grotesk-latin-wght-normal\.woff2\?url['"];/,
    )?.[1];
    const sourceSerifVar = layoutSource.match(
      /import\s+(\w+)\s+from\s+['"]@fontsource-variable\/source-serif-4\/files\/source-serif-4-latin-(?:opsz|wght)-normal\.woff2\?url['"];/,
    )?.[1];

    expect(schibstedVar).toBeTruthy();
    expect(sourceSerifVar).toBeTruthy();

    const preloadLinks = extractFontPreloadLinks(headHtml);
    expect(preloadLinks).toHaveLength(2);

    for (const varName of [schibstedVar!, sourceSerifVar!]) {
      const matchingTag = preloadLinks.find((tag) =>
        tag.includes(`href={${varName}}`),
      );
      expect(matchingTag, `preload link for ${varName}`).toBeDefined();
      expect(matchingTag).toMatch(/\bas="font"/);
      expect(matchingTag).toMatch(/\btype="font\/woff2"/);
      expect(matchingTag).toMatch(/\bcrossorigin\b/);
    }
  });

  it('keeps the Source Serif 4 preload axis aligned with its CSS import', () => {
    const cssImport = layoutSource.match(
      /import\s+['"]@fontsource-variable\/source-serif-4(?:\/(opsz|wght)(?:\.css)?)?['"];/,
    );
    const preloadImport = layoutSource.match(
      /import\s+\w+\s+from\s+['"]@fontsource-variable\/source-serif-4\/files\/source-serif-4-latin-(opsz|wght)-normal\.woff2\?url['"];/,
    );

    expect(cssImport).not.toBeNull();
    expect(preloadImport).not.toBeNull();

    const expectedAxis = cssImport![1] ?? 'wght';
    expect(preloadImport![1]).toBe(expectedAxis);
  });

  it('preloads only the base Latin subsets and leaves extended/non-Latin subsets lazy', () => {
    const woff2UrlImports =
      layoutSource.match(
        /from\s+['"]@fontsource-variable\/[^'"]+\.woff2\?url['"]/g,
      ) ?? [];

    expect(woff2UrlImports).toHaveLength(2);
    for (const spec of woff2UrlImports) {
      expect(spec).toContain('-latin-');
      expect(spec).not.toMatch(/latin-ext|cyrillic|greek|vietnamese/);
    }
  });
});
