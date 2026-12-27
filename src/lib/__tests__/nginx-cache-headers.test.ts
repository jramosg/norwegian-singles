import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const nginxConfPath = resolve(repoRoot, 'nginx.conf');

function extractLocationBlock(config: string, headerPattern: RegExp): string {
  const match = headerPattern.exec(config);
  if (!match || match.index === undefined) {
    return '';
  }

  const start = config.indexOf('{', match.index);
  if (start === -1) {
    return '';
  }

  let depth = 0;
  for (let i = start; i < config.length; i += 1) {
    if (config[i] === '{') depth += 1;
    else if (config[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return config.slice(match.index, i + 1);
      }
    }
  }

  return '';
}

describe('nginx.conf /_astro/ cache headers', () => {
  const nginxConf = readFileSync(nginxConfPath, 'utf8');

  it('uses the ^~ preferential prefix modifier for /_astro/ so regex locations cannot override it', () => {
    const astroBlock = extractLocationBlock(
      nginxConf,
      /location\s+\^~\s+\/_astro\/\s*\{/,
    );

    expect(
      astroBlock,
      'nginx.conf must define `location ^~ /_astro/` so static asset regexes do not strip immutable caching',
    ).not.toBe('');
    expect(astroBlock).toMatch(
      /add_header\s+Cache-Control\s+"[^"]*\bimmutable\b[^"]*";/,
    );
    expect(astroBlock).toMatch(
      /add_header\s+Cache-Control\s+"public,\s*immutable,\s*no-transform";/,
    );
    expect(astroBlock).toContain('include /etc/nginx/security-headers.conf;');
  });

  it('keeps non-/_astro/ static asset caching without immutable', () => {
    const staticRegexBlock = extractLocationBlock(
      nginxConf,
      /location\s+~\*\s+\\\.\(\?:js\|css\|[^)]+\)\$\s*\{/,
    );

    expect(staticRegexBlock).not.toBe('');
    expect(staticRegexBlock).toMatch(
      /add_header\s+Cache-Control\s+"public,\s*no-transform";/,
    );
    expect(staticRegexBlock).not.toMatch(/\bimmutable\b/);
    expect(staticRegexBlock).toContain(
      'include /etc/nginx/security-headers.conf;',
    );
  });
});
