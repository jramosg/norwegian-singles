import { vi } from 'vitest';

export type MockListener = (event?: Record<string, unknown>) => void;

export interface MockElementOptions {
  dataset?: Record<string, string | undefined>;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  textContent?: string;
  closest?: (selector: string) => unknown;
}

export function createMockElement(options: MockElementOptions = {}) {
  const listeners = new Map<string, MockListener[]>();
  const attributes = new Map<string, string>();
  const classes = new Set<string>();
  const dataset: Record<string, string | undefined> = { ...options.dataset };

  return {
    attributes,
    classes,
    dataset,
    value: options.value ?? '',
    checked: options.checked ?? false,
    disabled: options.disabled ?? false,
    hidden: options.hidden ?? false,
    textContent: options.textContent ?? '',
    scrollWidth: 0,
    clientWidth: 0,
    scrollLeft: 0,
    scrollHeight: 0,
    clientHeight: 0,
    scrollTop: 0,
    focus: vi.fn(),
    getBoundingClientRect: vi.fn(() => ({ top: 0 })),
    scrollIntoView: vi.fn(),
    querySelector: vi.fn((_selector: string): unknown => null),
    closest: options.closest ?? ((_selector: string): unknown => null),
    getAttribute(name: string) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    removeAttribute(name: string) {
      attributes.delete(name);
    },
    classList: {
      contains(name: string) {
        return classes.has(name);
      },
      toggle(name: string, force?: boolean) {
        const shouldAdd = force === undefined ? !classes.has(name) : force;
        if (shouldAdd) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
        return shouldAdd;
      },
    },
    addEventListener(type: string, listener: MockListener) {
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
}

export type MockElement = ReturnType<typeof createMockElement>;
