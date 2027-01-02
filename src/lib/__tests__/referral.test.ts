import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlan } from '../plan-generator';
import { encodePlanInput } from '../plan-url';
import {
  appendReferralParam,
  arePlansEquivalent,
  clearSessionReferral,
  getSessionReferral,
  parseReferralSource,
  REFERRAL_STORAGE_KEY,
  resolvePlanHydration,
  saveSessionReferral,
  stripReferralParam,
} from '../referral';

const savedPlan = createPlan({
  raceDistance: '10K',
  raceTime: '42:00',
  weeklyHours: 8,
  unit: 'km',
});

const friendPlan = createPlan({
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('referral helpers', () => {
  it('validates only fixed-enum referral sources', () => {
    expect(parseReferralSource('plan-link')).toBe('plan-link');
    expect(parseReferralSource('plan-card')).toBe('plan-card');
    expect(parseReferralSource('vdot-link')).toBe('vdot-link');
    expect(parseReferralSource('user-123')).toBeNull();
    expect(parseReferralSource('')).toBeNull();
    expect(parseReferralSource(null)).toBeNull();
    expect(parseReferralSource(undefined)).toBeNull();
  });

  it('appends and strips ref parameters on absolute and relative URLs while preserving hash and query params', () => {
    const abs =
      'https://norwegian-singles.app/en/plan/?d=5K&rt=20%3A00&h=6&u=km#week';
    const withRef = appendReferralParam(abs, 'plan-link');
    expect(withRef).toBe(
      'https://norwegian-singles.app/en/plan/?d=5K&rt=20%3A00&h=6&u=km&ref=plan-link#week',
    );
    expect(stripReferralParam(withRef)).toBe(abs);

    const rel = '/en/plan?d=5K&rt=20%3A00&h=6&u=km';
    const relWithRef = appendReferralParam(rel, 'vdot-link');
    expect(relWithRef).toBe('/en/plan?d=5K&rt=20%3A00&h=6&u=km&ref=vdot-link');
    expect(stripReferralParam(relWithRef)).toBe(rel);

    expect(stripReferralParam('/en/vdot-calculator/?ref=vdot-link')).toBe(
      '/en/vdot-calculator/',
    );
  });

  it('stores, reads, and clears session referral safely', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });

    expect(getSessionReferral()).toBeNull();
    saveSessionReferral('vdot-link');
    expect(store.get(REFERRAL_STORAGE_KEY)).toBe('vdot-link');
    expect(getSessionReferral()).toBe('vdot-link');

    store.set(REFERRAL_STORAGE_KEY, 'invalid-source');
    expect(getSessionReferral()).toBeNull();

    clearSessionReferral();
    expect(store.has(REFERRAL_STORAGE_KEY)).toBe(false);
  });

  it('compares plans for equivalence across equivalent URL encodings', () => {
    const viaT5 = createPlan({
      time5K: '20:00',
      weeklyHours: 6,
      unit: 'km',
    });
    const bakkenPlan = createPlan({
      raceDistance: '5K',
      raceTime: '20:00',
      weeklyHours: 6,
      unit: 'km',
      paceModel: 'bakken',
    });
    expect(arePlansEquivalent(friendPlan, viaT5)).toBe(true);
    expect(arePlansEquivalent(friendPlan, savedPlan)).toBe(false);
    expect(arePlansEquivalent(friendPlan, bakkenPlan)).toBe(false);
  });
});

describe('resolvePlanHydration', () => {
  it('opens a shared plan in preview mode without saving when ref=plan-link and no saved plan exists', () => {
    const params = new URLSearchParams(
      `${encodePlanInput(friendPlan.input)}&ref=plan-link`,
    );
    const result = resolvePlanHydration(params, null, createPlan);

    expect(result.plan?.input.raceTime).toBe('20:00');
    expect(result.isSharedPreview).toBe(true);
    expect(result.savedPlanBackup).toBeNull();
    expect(result.refSource).toBe('plan-link');
    expect(result.shouldSave).toBe(false);
    expect(result.shouldReplaceUrl).toBe(true);
    expect(result.urlFailed).toBe(false);
  });

  it('preserves existing saved plan in preview mode when ref=plan-card is present', () => {
    const params = new URLSearchParams(
      `${encodePlanInput(friendPlan.input)}&ref=plan-card`,
    );
    const result = resolvePlanHydration(params, savedPlan, createPlan);

    expect(result.plan?.input.raceTime).toBe('20:00');
    expect(result.isSharedPreview).toBe(true);
    expect(result.savedPlanBackup).toEqual(savedPlan);
    expect(result.refSource).toBe('plan-card');
    expect(result.shouldSave).toBe(false);
    expect(result.shouldReplaceUrl).toBe(true);
  });

  it('enters preview mode without overwriting saved plan when URL plan differs even without ref', () => {
    const params = new URLSearchParams(encodePlanInput(friendPlan.input));
    const result = resolvePlanHydration(params, savedPlan, createPlan);

    expect(result.plan?.input.raceTime).toBe('20:00');
    expect(result.isSharedPreview).toBe(true);
    expect(result.savedPlanBackup).toEqual(savedPlan);
    expect(result.refSource).toBeNull();
    expect(result.shouldSave).toBe(false);
    expect(result.shouldReplaceUrl).toBe(false);
  });

  it('hydrates normally without preview mode when returning runner opens their own bookmarked URL', () => {
    const params = new URLSearchParams(encodePlanInput(savedPlan.input));
    const result = resolvePlanHydration(params, savedPlan, createPlan);

    expect(result.plan?.input.raceTime).toBe('42:00');
    expect(result.isSharedPreview).toBe(false);
    expect(result.savedPlanBackup).toBeNull();
    expect(result.shouldSave).toBe(true);
    expect(result.shouldReplaceUrl).toBe(false);
  });

  it('falls back to existing saved plan and flags urlFailed on broken shared link', () => {
    const params = new URLSearchParams('h=6&u=km&ref=plan-link');
    const result = resolvePlanHydration(params, savedPlan, createPlan);

    expect(result.plan).toEqual(savedPlan);
    expect(result.isSharedPreview).toBe(false);
    expect(result.urlFailed).toBe(true);
    expect(result.shouldReplaceUrl).toBe(true);
  });
});
