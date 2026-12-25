import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';

export function loadAstroScript(
  fileUrl: URL,
  options: { compile?: boolean } = {},
): string {
  const source = readFileSync(fileUrl, 'utf8');
  const match = source.match(/<script\b[^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error(`Script block is missing in ${fileUrl.pathname}.`);
  }
  if (!options.compile) {
    return match[1];
  }
  return transformSync(match[1], {
    loader: 'ts',
    format: 'cjs',
    target: 'es2022',
  }).code;
}

export function runAstroScript(
  code: string,
  context: Record<string, unknown>,
): void {
  runInNewContext(code, { exports: {}, ...context });
}
