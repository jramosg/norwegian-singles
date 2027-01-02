import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SavedPlan, TrainingPaces, UserInput } from '../../types';
import {
  clearRetestSnooze,
  getPlanAgeDays,
  getPlanAgeDaysBucket,
  getRetestSnoozeUntil,
  isPlanRetestDue,
  isRetestBannerSnoozed,
  isValidSavedPlan,
  isValidTrainingPaces,
  isValidUserInput,
  loadPlan,
  loadPlanWithStatus,
  RETEST_SNOOZE_DAYS,
  savePlan,
  snoozeRetestBanner,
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

describe('plan-age and retest snooze helpers', () => {
  const originalStorage = globalThis.localStorage;
  const baseNow = Date.parse('2026-07-13T00:00:00.000Z'); // 42 days after 2026-06-01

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

  it('computes elapsed days, coarse buckets, and 42-day retest due threshold', () => {
    expect(getPlanAgeDays(validPlan, baseNow)).toBe(42);
    expect(
      getPlanAgeDays(validPlan, Date.parse('2026-07-12T23:59:59.000Z')),
    ).toBe(41);
    expect(
      getPlanAgeDays(validPlan, Date.parse('2026-05-01T00:00:00.000Z')),
    ).toBe(0);
    expect(getPlanAgeDays({ createdAt: 'not-a-date' }, baseNow)).toBeNull();
    expect(getPlanAgeDays({ createdAt: '' }, baseNow)).toBeNull();

    expect(getPlanAgeDaysBucket(null)).toBe('0-6');
    expect(getPlanAgeDaysBucket(0)).toBe('0-6');
    expect(getPlanAgeDaysBucket(6)).toBe('0-6');
    expect(getPlanAgeDaysBucket(7)).toBe('7-41');
    expect(getPlanAgeDaysBucket(41)).toBe('7-41');
    expect(getPlanAgeDaysBucket(42)).toBe('42+');
    expect(getPlanAgeDaysBucket(90)).toBe('42+');

    expect(
      isPlanRetestDue(validPlan, Date.parse('2026-07-12T12:00:00.000Z')),
    ).toBe(false);
    expect(isPlanRetestDue(validPlan, baseNow)).toBe(true);
    expect(isPlanRetestDue({ createdAt: 'invalid' }, baseNow)).toBe(false);
  });

  it('stores, checks, expires, and clears the 14-day retest snooze timestamp', () => {
    expect(getRetestSnoozeUntil()).toBeNull();
    expect(isRetestBannerSnoozed(baseNow)).toBe(false);

    const until = snoozeRetestBanner(RETEST_SNOOZE_DAYS, baseNow);
    expect(until).toBe(baseNow + 14 * 24 * 60 * 60 * 1000);
    expect(getRetestSnoozeUntil()).toBe(until);
    expect(isRetestBannerSnoozed(baseNow + 1000)).toBe(true);
    expect(isRetestBannerSnoozed(until!)).toBe(false);
    expect(isRetestBannerSnoozed(until! + 1000)).toBe(false);

    clearRetestSnooze();
    expect(getRetestSnoozeUntil()).toBeNull();
    expect(isRetestBannerSnoozed(baseNow)).toBe(false);
  });

  it('handles restricted or throwing localStorage silently', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem() {
          throw new Error('SecurityError');
        },
        setItem() {
          throw new Error('QuotaExceededError');
        },
        removeItem() {
          throw new Error('SecurityError');
        },
      },
      configurable: true,
      writable: true,
    });

    expect(getRetestSnoozeUntil()).toBeNull();
    expect(isRetestBannerSnoozed(baseNow)).toBe(false);
    expect(snoozeRetestBanner(14, baseNow)).toBeNull();
    expect(() => clearRetestSnooze()).not.toThrow();
  });
});
