import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyUnitToPlan, resolveInitialFormValues } from '../form-defaults';
import { createPlan } from '../plan-generator';
import { decodePlanInput } from '../plan-url';
import { commitPlanEdit, resetPlan, syncPlanLinks } from '../plan-session';
import { loadPlan, savePlan } from '../storage';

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
    expect(loadPlan()?.input).toEqual(original.input);
    expect(location.search).toBe('?other=secret');
    expect(resolveInitialFormValues(loadPlan()?.input).raceTime).toBe('20:00');
    commitPlanEdit(edited);
    expect(loadPlan()?.paces).toEqual(edited.paces);
    commitPlanEdit(applyUnitToPlan(edited, 'mile'));
    for (const url of [location, ...links]) {
      expect(decodePlanInput(url.searchParams)).toMatchObject({
        ...edited.input,
        unit: 'mile',
      });
    }
    expect(loadPlan()?.input.unit).toBe('mile');
  });

  it('confirms before clearing the plan and going back to the calculator', () => {
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    resetPlan('es', 'Confirm');
    expect(loadPlan()?.input).toEqual(original.input);
    expect(location.replace).not.toHaveBeenCalled();
    resetPlan('es', 'Confirm');
    expect(loadPlan()).toBeNull();
    expect(location.replace).toHaveBeenCalledWith('/es/');
  });

  it('preserves the preview flag and leaves the saved plan untouched', () => {
    location.hash = '#preview-truelabs';
    commitPlanEdit(edited);
    commitPlanEdit(applyUnitToPlan(edited, 'mile'));
    expect(location.hash).toBe('#preview-truelabs');
    expect(links[0].hash).toBe(location.hash);
    expect(loadPlan()?.input).toEqual(original.input);
    resetPlan('en', 'Confirm');
    expect(loadPlan()?.input).toEqual(original.input);
  });

  it('preserves active tab in URL and language links', () => {
    const marathonPlan = createPlan({
      ...original.input,
      marathonDate: '2027-04-18',
    });
    syncPlanLinks(marathonPlan, true, { tab: 'marathon' });
    for (const url of [location, ...links]) {
      expect(url.searchParams.get('tab')).toBe('marathon');
    }

    syncPlanLinks(marathonPlan, true, { tab: 'week' });
    for (const url of [location, ...links]) {
      expect(url.searchParams.has('tab')).toBe(false);
    }
  });

  it('emits plan_edit telemetry with editType on commitPlanEdit outside preview mode', () => {
    const sendBeacon = vi.fn<(url: string) => boolean>(() => true);
    const dispatchEvent = vi.fn(() => true);
    vi.stubGlobal('navigator', { sendBeacon });
    vi.stubGlobal('window', {
      location,
      confirm: vi.fn(() => true),
      dispatchEvent,
      history: {
        replaceState: (_state: unknown, _title: string, url: string) => {
          location.href = new URL(url, location).href;
        },
      },
    });
    vi.stubGlobal('document', {
      documentElement: { dataset: { locale: 'en' } },
      querySelectorAll: () => links,
    });

    commitPlanEdit(edited, { tab: 'week' }, 'inputs');
    commitPlanEdit(applyUnitToPlan(edited, 'mile'), { tab: 'week' }, 'unit');

    expect(sendBeacon).toHaveBeenCalledTimes(2);
    expect(sendBeacon.mock.calls[0][0]).toContain('event=plan_edit');
    expect(sendBeacon.mock.calls[0][0]).toContain('editType%3Dinputs');
    expect(sendBeacon.mock.calls[1][0]).toContain('editType%3Dunit');

    location.hash = '#preview-truelabs';
    commitPlanEdit(edited, { tab: 'week' }, 'schedule');
    expect(sendBeacon).toHaveBeenCalledTimes(2);
  });
});
