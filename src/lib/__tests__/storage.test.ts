import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPlan, loadPlan, savePlan } from '../storage';
import type { SavedPlan } from '../../types';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

const samplePlan: SavedPlan = {
  input: {
    raceDistance: '5K',
    raceTime: '20:00',
    weeklyHours: 6,
    unit: 'km',
    marathonDate: '2027-04-18',
  },
  paces: {
    fiveKSeconds: 1200,
    rep3min: 252,
    rep6min: 260,
    rep10min: 269,
    easy: 335,
    marathonPace: 280,
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips savePlan, loadPlan, and clearPlan', () => {
    expect(loadPlan()).toBeNull();

    savePlan(samplePlan);
    const loaded = loadPlan();
    expect(loaded).not.toBeNull();
    expect(loaded?.input).toEqual(samplePlan.input);
    expect(loaded?.paces).toEqual(samplePlan.paces);
    expect(typeof loaded?.updatedAt).toBe('string');

    clearPlan();
    expect(loadPlan()).toBeNull();
  });

  it('persists updated unit preferences when saving an updated plan', () => {
    savePlan(samplePlan);
    savePlan({
      ...samplePlan,
      input: { ...samplePlan.input, unit: 'mile' },
    });

    expect(loadPlan()?.input.unit).toBe('mile');
  });

  it('returns null when localStorage contains malformed JSON', () => {
    localStorage.setItem('nsm-plan-v2', '{invalid-json');
    expect(loadPlan()).toBeNull();
  });

  it('handles unavailable localStorage without throwing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    });

    expect(() => savePlan(samplePlan)).not.toThrow();
    expect(loadPlan()).toBeNull();
    expect(() => clearPlan()).not.toThrow();
  });
});
