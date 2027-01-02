import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const layoutSource = readFileSync(
  new URL('../Layout.astro', import.meta.url),
  'utf8',
);
const globalCss = readFileSync(
  new URL('../../styles/global.css', import.meta.url),
  'utf8',
);

describe('Layout Source Serif 4 font loading', () => {
  it('imports the weight-only stylesheet instead of the optical-size stylesheet', () => {
    expect(layoutSource).toContain(
      "import '@fontsource-variable/source-serif-4/wght.css';",
    );
    expect(layoutSource).not.toContain('source-serif-4/opsz.css');
  });

  it('omits unused font-optical-sizing while preserving heading typography', () => {
    expect(globalCss).not.toContain('font-optical-sizing');
    expect(globalCss).toContain("'Source Serif 4 Variable'");
    expect(globalCss).toContain('font-family: var(--font-display);');
    expect(globalCss).toContain('font-weight: 500;');
  });
});
