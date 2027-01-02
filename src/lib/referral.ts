/**
 * Fixed-enum referral tracking and non-destructive shared-plan hydration helpers.
 * Never encodes user IDs or personal data in query parameters.
 */

import type { EasyStep, SavedPlan, UserInput } from '../types';
import { decodePlanInput, encodePlanInput } from './plan-url';
import {
  encodeDatedSessionOverrides,
  encodeSessionOverrides,
} from './weekly-overrides';

export const REFERRAL_SOURCES = [
  'plan-link',
  'plan-card',
  'vdot-link',
] as const;

export type ReferralSource = (typeof REFERRAL_SOURCES)[number];

export const REFERRAL_STORAGE_KEY = 'nsm-referral-source';

const REFERRAL_SOURCE_SET: ReadonlySet<string> = new Set(REFERRAL_SOURCES);

const PLAN_QUERY_KEYS = [
  'd',
  'rt',
  'cd',
  'cu',
  't5',
  't10',
  'tp',
  'tpu',
  'h',
  'u',
  'm',
  'mw',
  'mwork',
  'rd',
  'lr',
  'ws',
  'o',
  'st',
  'pm',
  'dt',
  'x',
  'ov',
  'dov',
  'warmup',
  'cooldown',
];

export function parseReferralSource(
  value: string | null | undefined,
): ReferralSource | null {
  if (!value) return null;
  return REFERRAL_SOURCE_SET.has(value) ? (value as ReferralSource) : null;
}

export function appendReferralParam(
  url: string,
  source: ReferralSource,
): string {
  const isAbsolute = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(url);
  const parsed = new URL(url, 'https://norwegian-singles.app');
  parsed.searchParams.set('ref', source);
  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function stripReferralParam(url: string): string {
  const isAbsolute = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(url);
  const parsed = new URL(url, 'https://norwegian-singles.app');
  parsed.searchParams.delete('ref');
  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function saveSessionReferral(source: ReferralSource): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(REFERRAL_STORAGE_KEY, source);
    }
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

export function getSessionReferral(): ReferralSource | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    return parseReferralSource(sessionStorage.getItem(REFERRAL_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearSessionReferral(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(REFERRAL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures.
  }
}

function sameDayOrder(a?: number[], b?: number[]): boolean {
  if (!a && !b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function sameEasyStep(a?: EasyStep, b?: EasyStep): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if ('minutes' in a && 'minutes' in b) return a.minutes === b.minutes;
  if ('meters' in a && 'meters' in b) return a.meters === b.meters;
  return false;
}

export function arePlansEquivalent(a: SavedPlan, b: SavedPlan): boolean {
  if (encodePlanInput(a.input) === encodePlanInput(b.input)) return true;

  return (
    Math.abs(a.paces.fiveKSeconds - b.paces.fiveKSeconds) < 0.5 &&
    a.input.weeklyHours === b.input.weeklyHours &&
    a.input.unit === b.input.unit &&
    (a.input.marathonDate ?? null) === (b.input.marathonDate ?? null) &&
    (a.input.marathonWeeks ?? null) === (b.input.marathonWeeks ?? null) &&
    (a.input.marathonWorkoutMode ?? null) ===
      (b.input.marathonWorkoutMode ?? null) &&
    (a.input.runDays ?? null) === (b.input.runDays ?? null) &&
    (a.input.longRunDay ?? 'sunday') === (b.input.longRunDay ?? 'sunday') &&
    (a.input.weekStart ?? 'monday') === (b.input.weekStart ?? 'monday') &&
    (a.input.subTMode ?? 'time') === (b.input.subTMode ?? 'time') &&
    a.paces.model === b.paces.model &&
    Boolean(a.input.doubleThreshold) === Boolean(b.input.doubleThreshold) &&
    Boolean(a.input.xSession) === Boolean(b.input.xSession) &&
    sameDayOrder(a.input.dayOrder, b.input.dayOrder) &&
    encodeSessionOverrides(a.input.sessionOverrides) ===
      encodeSessionOverrides(b.input.sessionOverrides) &&
    encodeDatedSessionOverrides(a.input.datedOverrides) ===
      encodeDatedSessionOverrides(b.input.datedOverrides) &&
    sameEasyStep(
      a.input.workoutSettings?.warmup,
      b.input.workoutSettings?.warmup,
    ) &&
    sameEasyStep(
      a.input.workoutSettings?.cooldown,
      b.input.workoutSettings?.cooldown,
    )
  );
}

export interface PlanHydrationDecision {
  plan: SavedPlan | null;
  isSharedPreview: boolean;
  savedPlanBackup: SavedPlan | null;
  refSource: ReferralSource | null;
  shouldSave: boolean;
  shouldReplaceUrl: boolean;
  urlFailed: boolean;
}

/**
 * Pure hydration decision for PlanViewer.
 * Reads any existing saved plan first so shared or differing URL plans open
 * in a non-destructive in-memory preview without overwriting localStorage.
 */
export function resolvePlanHydration(
  params: URLSearchParams,
  existingSavedPlan: SavedPlan | null,
  buildPlan: (input: UserInput) => SavedPlan,
): PlanHydrationDecision {
  const refSource = parseReferralSource(params.get('ref'));
  const hasRefParam = params.has('ref');
  const hasPlanParams = PLAN_QUERY_KEYS.some((key) => params.has(key));
  const fromUrl = decodePlanInput(params);

  let urlPlan: SavedPlan | null = null;
  let urlSucceeded = false;
  let urlFailed = hasPlanParams && !fromUrl;
  let droppedInvalidMarathonParam = false;

  if (fromUrl) {
    try {
      urlPlan = buildPlan(fromUrl);
      urlSucceeded = true;
      droppedInvalidMarathonParam = params.has('m') && !fromUrl.marathonDate;
    } catch {
      urlPlan = null;
      urlFailed = true;
    }
  }

  if (urlPlan) {
    const differsFromSaved = Boolean(
      existingSavedPlan && !arePlansEquivalent(urlPlan, existingSavedPlan),
    );
    const isSharedPreview = Boolean(refSource) || differsFromSaved;

    return {
      plan: urlPlan,
      isSharedPreview,
      savedPlanBackup: isSharedPreview ? existingSavedPlan : null,
      refSource,
      shouldSave: !isSharedPreview,
      shouldReplaceUrl:
        !urlSucceeded || droppedInvalidMarathonParam || hasRefParam,
      urlFailed: false,
    };
  }

  return {
    plan: existingSavedPlan,
    isSharedPreview: false,
    savedPlanBackup: null,
    refSource,
    shouldSave: false,
    shouldReplaceUrl: Boolean(existingSavedPlan) || hasRefParam,
    urlFailed,
  };
}
