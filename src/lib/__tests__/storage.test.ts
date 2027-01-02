import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SavedPlan, TrainingPaces, UserInput } from '../../types';
import {
  isValidSavedPlan,
  isValidTrainingPaces,
  isValidUserInput,
  loadPlan,
  loadPlanWithStatus,
  savePlan,
} from '../storage';

const validPaces: TrainingPaces = {
  fiveKSeconds: 1200,
  rep3min: 245,
  rep6min: 252,
  rep10min: 260,
  easy: 330,
  marathonPace: 275,
};

const validInput: UserInput = {
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
  marathonDate: '2026-10-18',
};

const validPlan: SavedPlan = {
  input: validInput,
  paces: validPaces,
  createdAt: '2026-06-01T00:00:00.000Z',
  updatedAt: '2026-06-01T00:00:00.000Z',
};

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
      return store.get(key) ?? null;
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

describe('storage runtime validators', () => {
  it('accepts valid current and legacy UserInput objects', () => {
    expect(isValidUserInput(validInput)).toBe(true);
    expect(
      isValidUserInput({
        time5K: '20:00',
        weeklyHours: 5.5,
        unit: 'mile',
      }),
    ).toBe(true);
    expect(
      isValidUserInput({
        time10K: '42:00',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toBe(true);
    expect(
      isValidUserInput({
        raceDistance: 'custom',
        raceTime: '1:00:00',
        customDistance: 15,
        customDistanceUnit: 'km',
        weeklyHours: 6.5,
        unit: 'km',
      }),
    ).toBe(true);
    expect(
      isValidUserInput({
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'km',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toBe(true);
  });

  it('rejects partial or malformed UserInput objects', () => {
    expect(isValidUserInput(null)).toBe(false);
    expect(isValidUserInput({})).toBe(false);
    expect(isValidUserInput({ weeklyHours: 6, unit: 'km' })).toBe(false);
    expect(
      isValidUserInput({
        inputMode: 'invalid',
        thresholdPace: '4:15',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toBe(false);
    expect(
      isValidUserInput({
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'yards',
        weeklyHours: 6,
        unit: 'km',
      }),
    ).toBe(false);
    expect(isValidUserInput({ ...validInput, weeklyHours: Number.NaN })).toBe(
      false,
    );
    expect(isValidUserInput({ ...validInput, weeklyHours: 0 })).toBe(false);
    expect(isValidUserInput({ ...validInput, unit: 'yards' })).toBe(false);
    expect(isValidUserInput({ ...validInput, raceDistance: '50K' })).toBe(
      false,
    );
    expect(
      isValidUserInput({ ...validInput, marathonDate: '2026-02-30' }),
    ).toBe(false);
    expect(isValidUserInput({ ...validInput, marathonDate: 'foo' })).toBe(
      false,
    );
  });

  it('validates TrainingPaces and SavedPlan', () => {
    expect(isValidTrainingPaces(validPaces)).toBe(true);
    expect(
      isValidTrainingPaces({ ...validPaces, easy: Number.POSITIVE_INFINITY }),
    ).toBe(false);
    expect(isValidTrainingPaces({ ...validPaces, rep3min: -10 })).toBe(false);
    expect(isValidSavedPlan(validPlan)).toBe(true);
    expect(isValidSavedPlan({ ...validPlan, input: {} })).toBe(false);
    expect(isValidSavedPlan({ ...validPlan, paces: {} })).toBe(false);
    expect(isValidSavedPlan({ ...validPlan, createdAt: 123 })).toBe(false);
  });
});

describe('loadPlan and loadPlanWithStatus', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('preserves and loads a valid legacy nsm-plan-v2 record without ranges', () => {
    savePlan(validPlan);
    const result = loadPlanWithStatus();
    expect(result.reason).toBeNull();
    expect(result.plan).toMatchObject({
      input: validInput,
      paces: validPaces,
      createdAt: validPlan.createdAt,
    });
    expect(result.plan?.paces.ranges).toBeUndefined();
    expect(loadPlan()).not.toBeNull();
  });

  it('leaves unreadable plans untouched during builder prefill', () => {
    localStorage.setItem('nsm-plan-v2', '{');
    expect(loadPlanWithStatus({ clearCorrupt: false }).plan).toBeNull();
    expect(localStorage.getItem('nsm-plan-v2')).toBe('{');
  });

  it('clears nsm-plan-v2 and returns null for {} or partial payloads', () => {
    for (const payload of [
      '{}',
      JSON.stringify({ input: { weeklyHours: 6 } }),
      JSON.stringify({ ...validPlan, input: { ...validInput, unit: 'bad' } }),
      JSON.stringify({
        ...validPlan,
        input: { ...validInput, marathonDate: '2026-02-30' },
      }),
      '{not-json',
    ]) {
      localStorage.setItem('nsm-plan-v2', payload);
      const result = loadPlanWithStatus();
      expect(result).toEqual({ plan: null, reason: 'corrupt-storage' });
      expect(localStorage.getItem('nsm-plan-v2')).toBeNull();
    }
  });

  it('returns null with no recovery reason when storage is empty', () => {
    expect(loadPlanWithStatus()).toEqual({ plan: null, reason: null });
    expect(loadPlan()).toBeNull();
  });
});

it('accepts only valid saved weekly schedule settings', () => {
  expect(
    isValidUserInput({
      ...validInput,
      runDays: 4,
      weekStart: 'sunday',
      longRunDay: 'saturday',
      dayOrder: [0, 1, 3, 2, 4, 5, 6],
      subTMode: 'distance',
    }),
  ).toBe(true);
  expect(
    isValidUserInput({
      ...validInput,
      subTMode: 'time',
    }),
  ).toBe(true);
  for (const invalid of [
    { runDays: 3 },
    { longRunDay: 'monday' },
    { weekStart: 'friday' },
    { dayOrder: [0, 1, 2, 3, 4, 5, 5] },
    { subTMode: 'meters' },
    { subTMode: 42 },
  ]) {
    expect(isValidUserInput({ ...validInput, ...invalid })).toBe(false);
  }
});

describe('heart rate BPM bounds validation in storage', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('accepts integer maxHr and lthr within 100-230 BPM', () => {
    expect(isValidUserInput({ ...validInput, maxHr: 100 })).toBe(true);
    expect(isValidUserInput({ ...validInput, maxHr: 190 })).toBe(true);
    expect(isValidUserInput({ ...validInput, maxHr: 230 })).toBe(true);
    expect(isValidUserInput({ ...validInput, lthr: 100 })).toBe(true);
    expect(isValidUserInput({ ...validInput, lthr: 172 })).toBe(true);
    expect(isValidUserInput({ ...validInput, lthr: 230 })).toBe(true);
  });

  it('rejects out-of-range, non-integer, and non-numeric maxHr or lthr', () => {
    for (const invalid of [
      { maxHr: 99 },
      { maxHr: 231 },
      { maxHr: 0 },
      { maxHr: -180 },
      { maxHr: 189.5 },
      { maxHr: Number.NaN },
      { maxHr: Number.POSITIVE_INFINITY },
      { maxHr: '190' },
      { maxHr: null },
      { lthr: 99 },
      { lthr: 231 },
      { lthr: 171.2 },
      { lthr: Number.NaN },
      { lthr: '172' },
      { lthr: null },
    ]) {
      expect(isValidUserInput({ ...validInput, ...invalid })).toBe(false);
    }
  });

  it('clears saved plan when stored HR calibration is out of bounds', () => {
    localStorage.setItem(
      'nsm-plan-v2',
      JSON.stringify({
        ...validPlan,
        input: { ...validInput, maxHr: 260 },
      }),
    );
    expect(loadPlanWithStatus()).toEqual({
      plan: null,
      reason: 'corrupt-storage',
    });
    expect(localStorage.getItem('nsm-plan-v2')).toBeNull();
  });
});
