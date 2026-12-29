import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyUnitToPlan, resolveInitialFormValues } from '../form-defaults';
import { createPlan } from '../plan-generator';
import { decodePlanInput } from '../plan-url';
import { commitPlanEdit, resetPlan, syncPlanLinks } from '../plan-session';
import { loadPlanWithStatus, savePlan } from '../storage';

const original = createPlan({
  raceDistance: '5K',
  raceTime: '20:00',
  weeklyHours: 6,
  unit: 'km',
});
const edited = createPlan({
  ...original.input,
  raceTime: '21:00',
  weeklyHours: 7,
});

describe('plan editor session', () => {
  let links: URL[];
  let location: URL & { replace: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    const cache = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => cache.get(key) ?? null,
      setItem: (key: string, value: string) => cache.set(key, value),
      removeItem: (key: string) => cache.delete(key),
    });
    savePlan(original);
    links = ['de', 'es'].map(
      (lang) => new URL('https://example.org/' + lang + '/plan/'),
    );
    location = Object.assign(
      new URL('https://example.org/en/plan/?other=secret'),
      { replace: vi.fn() },
    );
    vi.stubGlobal('window', {
      location,
      confirm: vi.fn(() => true),
      history: {
        replaceState: (_state: unknown, _title: string, url: string) => {
          location.href = new URL(url, location).href;
        },
      },
    });
    vi.stubGlobal('document', { querySelectorAll: () => links });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('only carries plan parameters to both language menus on load', () => {
    syncPlanLinks(original, false);
    expect(location.search).toBe('?other=secret');
    for (const link of links) {
      expect(link.searchParams.has('other')).toBe(false);
      expect(decodePlanInput(link.searchParams)).toMatchObject(original.input);
    }
  });

  it('discards unsaved inputs and persists regenerated plans and unit changes on commit', () => {
    const draft = resolveInitialFormValues(original.input);
    draft.raceTime = '21:00';
    draft.unit = 'mile';
    expect(loadPlanWithStatus().plan?.input).toEqual(original.input);
    expect(location.search).toBe('?other=secret');
    expect(
      resolveInitialFormValues(loadPlanWithStatus().plan?.input).raceTime,
    ).toBe('20:00');
    commitPlanEdit(edited);
    expect(loadPlanWithStatus().plan?.paces).toEqual(edited.paces);
    commitPlanEdit(applyUnitToPlan(edited, 'mile'));
    for (const url of [location, ...links]) {
      expect(decodePlanInput(url.searchParams)).toMatchObject({
        ...edited.input,
        unit: 'mile',
      });
    }
    expect(loadPlanWithStatus().plan?.input.unit).toBe('mile');
  });

  it('confirms before clearing the plan and going back to the calculator', () => {
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    resetPlan('es', 'Confirm');
    expect(loadPlanWithStatus().plan?.input).toEqual(original.input);
    expect(location.replace).not.toHaveBeenCalled();
    resetPlan('es', 'Confirm');
    expect(loadPlanWithStatus().plan).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('/es/');
  });

  it('preserves the preview flag and leaves the saved plan untouched', () => {
    location.hash = '#preview-truelabs';
    commitPlanEdit(edited);
    commitPlanEdit(applyUnitToPlan(edited, 'mile'));
    expect(location.hash).toBe('#preview-truelabs');
    expect(links[0].hash).toBe(location.hash);
    expect(loadPlanWithStatus().plan?.input).toEqual(original.input);
    resetPlan('en', 'Confirm');
    expect(loadPlanWithStatus().plan?.input).toEqual(original.input);
  });

  it('preserves active tab and original marathon view in URL and language links', () => {
    const marathonPlan = createPlan({
      ...original.input,
      marathonDate: '2027-04-18',
    });
    syncPlanLinks(marathonPlan, true, {
      tab: 'marathon',
      marathonOriginal: true,
    });
    for (const url of [location, ...links]) {
      expect(url.searchParams.get('tab')).toBe('marathon');
      expect(url.searchParams.get('mo')).toBe('1');
    }

    syncPlanLinks(marathonPlan, true, { tab: 'week', marathonOriginal: false });
    for (const url of [location, ...links]) {
      expect(url.searchParams.has('tab')).toBe(false);
      expect(url.searchParams.has('mo')).toBe(false);
    }
  });
});
