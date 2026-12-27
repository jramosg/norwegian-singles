import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { describe, expect, it, vi } from 'vitest';

const repoRoot = new URL('../../..', import.meta.url).pathname;
const srcRoot = new URL('../..', import.meta.url).pathname;

const packageJson = JSON.parse(
  readFileSync(join(repoRoot, 'package.json'), 'utf8'),
) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const layoutSource = readFileSync(
  new URL('../../layouts/Layout.astro', import.meta.url),
  'utf8',
);
const thresholdChartSource = readFileSync(
  new URL('../ThresholdChart.astro', import.meta.url),
  'utf8',
);
const methodologySource = readFileSync(
  new URL('../MethodologySection.astro', import.meta.url),
  'utf8',
);

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (/\.(ts|tsx|js|mjs|astro)$/.test(entry)) {
      results.push(fullPath);
    }
  }
  return results;
}

const scriptMatch = methodologySource.match(
  /<script\b[^>]*>([\s\S]*?)<\/script>/,
);
if (!scriptMatch) {
  throw new Error('MethodologySection.astro script block is missing.');
}

const compiledMethodologyScript = transformSync(scriptMatch[1], {
  loader: 'ts',
  format: 'cjs',
  target: 'es2022',
}).code;

type Listener = (event?: Record<string, unknown>) => void;

interface MockNode {
  kind: 'element' | 'text';
  tagName?: string;
  className?: string;
  textContent: string;
  children: MockNode[];
  attributes: Map<string, string>;
  classes: Set<string>;
  dataset: Record<string, string>;
  styleProps: Map<string, string>;
  listeners: Map<string, Listener[]>;
  style: {
    setProperty: (name: string, value: string) => void;
    getPropertyValue: (name: string) => string;
  };
  classList: {
    add: (...names: string[]) => void;
    remove: (...names: string[]) => void;
    contains: (name: string) => boolean;
  };
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  append: (...nodes: MockNode[]) => void;
  addEventListener: (type: string, listener: Listener) => void;
  dispatch: (type: string, event?: Record<string, unknown>) => void;
}

function createMockElement(tagName = 'div', initialText = ''): MockNode {
  const attributes = new Map<string, string>();
  const classes = new Set<string>();
  const styleProps = new Map<string, string>();
  const listeners = new Map<string, Listener[]>();

  const node: MockNode = {
    kind: 'element',
    tagName,
    className: '',
    textContent: initialText,
    children: [],
    attributes,
    classes,
    dataset: {},
    styleProps,
    listeners,
    style: {
      setProperty(name: string, value: string) {
        styleProps.set(name, value);
      },
      getPropertyValue(name: string) {
        return styleProps.get(name) ?? '';
      },
    },
    classList: {
      add(...names: string[]) {
        for (const name of names) classes.add(name);
      },
      remove(...names: string[]) {
        for (const name of names) classes.delete(name);
      },
      contains(name: string) {
        return classes.has(name);
      },
    },
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
    append(...nodes: MockNode[]) {
      node.children.push(...nodes);
    },
    addEventListener(type: string, listener: Listener) {
      const list = listeners.get(type) ?? [];
      list.push(listener);
      listeners.set(type, list);
    },
    dispatch(type: string, event: Record<string, unknown> = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
  return node;
}

function createMockTextNode(text: string): MockNode {
  const node = createMockElement('#text', text);
  node.kind = 'text';
  return node;
}

function runMethodologyScript(options: {
  reducedMotion?: boolean;
  withIntersectionObserver?: boolean;
  text?: string;
}) {
  const {
    reducedMotion = false,
    withIntersectionObserver = true,
    text = 'Train just under threshold. Repeat with control.',
  } = options;

  const manifesto = createMockElement('p', text);
  const observed: MockNode[] = [];
  const unobserved: MockNode[] = [];
  let ioCallback:
    | ((entries: Array<{ isIntersecting: boolean; target: MockNode }>) => void)
    | null = null;

  class MockIntersectionObserver {
    constructor(
      callback: (
        entries: Array<{ isIntersecting: boolean; target: MockNode }>,
      ) => void,
    ) {
      ioCallback = callback;
    }
    observe(target: MockNode) {
      observed.push(target);
    }
    unobserve(target: MockNode) {
      unobserved.push(target);
    }
    disconnect() {}
  }

  const mockDocument = {
    querySelectorAll(selector: string) {
      return selector === '[data-reveal-words]' ? [manifesto] : [];
    },
    createElement(tag: string) {
      return createMockElement(tag);
    },
    createTextNode(value: string) {
      return createMockTextNode(value);
    },
  };

  const mockWindow = {
    matchMedia: vi.fn((query: string) => ({
      media: query,
      matches:
        query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
    })),
  };

  const context: Record<string, unknown> = {
    document: mockDocument,
    window: mockWindow,
    requestAnimationFrame: (cb: () => void) => cb(),
    setTimeout,
    clearTimeout,
    Map,
    Math,
    exports: {},
  };

  if (withIntersectionObserver) {
    context.IntersectionObserver = MockIntersectionObserver;
  }

  runInNewContext(compiledMethodologyScript, context);

  return {
    manifesto,
    observed,
    unobserved,
    triggerIntersection(isIntersecting: boolean) {
      ioCallback?.([{ isIntersecting, target: manifesto }]);
    },
  };
}

describe('GSAP removal and native motion regression checks', () => {
  it('removes gsap from dependencies and has zero gsap imports in src/', () => {
    expect(packageJson.dependencies?.gsap).toBeUndefined();
    expect(packageJson.devDependencies?.gsap).toBeUndefined();
    expect(existsSync(join(srcRoot, 'lib/motion.ts'))).toBe(false);

    const srcFiles = collectFiles(srcRoot).filter(
      (file) => !file.endsWith('Motion.test.ts'),
    );
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8');
      expect(content, file).not.toMatch(/['"]gsap(?:\/[^'"]*)?['"]/);
    }
  });

  it('removes motion-ok pre-paint hiding and initMotion from Layout.astro while keeping monetization', () => {
    expect(layoutSource).not.toContain('motion-ok');
    expect(layoutSource).not.toContain('__nsMotionReady');
    expect(layoutSource).not.toContain('initMotion');
    expect(layoutSource).toContain('observeMonetizationImpressions');
    expect(layoutSource).toContain('nsm-truelabs-dismissed');
  });

  it('animates ThresholdChart with CSS keyframes gated by prefers-reduced-motion: no-preference', () => {
    expect(thresholdChartSource).not.toContain('motion-ok');
    expect(thresholdChartSource).toContain('@keyframes tc-draw');
    expect(thresholdChartSource).toContain('@keyframes tc-fade');
    expect(thresholdChartSource).toContain(
      '@media (prefers-reduced-motion: no-preference)',
    );
    expect(thresholdChartSource).toMatch(
      /\[data-draw='line'\][\s\S]*animation:\s*tc-draw 1s [^\n]+ 0\.15s both;/,
    );
    expect(thresholdChartSource).toMatch(
      /\.tc-label[\s\S]*animation:\s*tc-fade 0\.4s [^\n]+ 0\.7s both;/,
    );
    expect(thresholdChartSource).toMatch(
      /\[data-draw='curve'\][\s\S]*animation:\s*tc-draw 2\.8s linear 0\.6s both;/,
    );
  });

  it('uses compositor-only opacity and transform transitions in MethodologySection without blur', () => {
    expect(methodologySource).not.toContain('filter');
    expect(methodologySource).not.toContain('blur(');
    expect(methodologySource).toContain('will-change: opacity, transform;');
    expect(methodologySource).toContain('will-change: auto;');
    expect(methodologySource).toContain(
      '@media (prefers-reduced-motion: no-preference)',
    );
  });
});

describe('MethodologySection IntersectionObserver word reveal', () => {
  it('splits words with sr-only accessibility, reveals on intersection, and releases will-change', () => {
    const text = 'Train just under threshold. Repeat with control.';
    const { manifesto, observed, unobserved, triggerIntersection } =
      runMethodologyScript({ text });

    expect(observed).toEqual([manifesto]);
    expect(manifesto.classList.contains('is-reveal-ready')).toBe(true);
    expect(manifesto.classList.contains('is-revealed')).toBe(false);

    const srOnly = manifesto.children.find(
      (child) => child.kind === 'element' && child.className === 'sr-only',
    );
    expect(srOnly?.textContent).toBe(text);

    const wordSpans = manifesto.children.filter(
      (child) => child.kind === 'element' && child.className === 'rw',
    );
    expect(wordSpans.map((w) => w.textContent)).toEqual([
      'Train',
      'just',
      'under',
      'threshold.',
      'Repeat',
      'with',
      'control.',
    ]);
    for (const span of wordSpans) {
      expect(span.getAttribute('aria-hidden')).toBe('true');
      expect(span.style.getPropertyValue('--rw-delay')).toMatch(/^\d+ms$/);
    }

    // Non-intersecting callback does not trigger reveal
    triggerIntersection(false);
    expect(manifesto.classList.contains('is-revealed')).toBe(false);
    expect(unobserved).toEqual([]);

    // Intersecting callback reveals and unobserves
    triggerIntersection(true);
    expect(unobserved).toEqual([manifesto]);
    expect(manifesto.classList.contains('is-revealed')).toBe(true);
    expect(manifesto.classList.contains('is-settled')).toBe(false);

    // Transition end on last word releases will-change via is-settled
    const lastWord = wordSpans[wordSpans.length - 1];
    lastWord.dispatch('transitionend', {
      target: lastWord,
      propertyName: 'opacity',
    });
    expect(manifesto.classList.contains('is-settled')).toBe(true);
  });

  it('leaves manifesto text unsplit and immediately visible under prefers-reduced-motion: reduce', () => {
    const text = 'Train just under threshold.';
    const { manifesto, observed } = runMethodologyScript({
      reducedMotion: true,
      text,
    });

    expect(observed).toEqual([]);
    expect(manifesto.children).toEqual([]);
    expect(manifesto.textContent).toBe(text);
    expect(manifesto.classList.contains('is-reveal-ready')).toBe(false);
  });

  it('leaves manifesto text unsplit when IntersectionObserver is unavailable', () => {
    const text = 'Train just under threshold.';
    const { manifesto, observed } = runMethodologyScript({
      withIntersectionObserver: false,
      text,
    });

    expect(observed).toEqual([]);
    expect(manifesto.children).toEqual([]);
    expect(manifesto.textContent).toBe(text);
  });
});
