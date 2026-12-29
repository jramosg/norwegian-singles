/**
 * Direct browser client and optional localStorage helper for syncing
 * structured workouts to Intervals.icu via the bulk events API.
 */

import type { IntervalsIcuEventPayload } from './workout-export';

export const DEFAULT_INTERVALS_ATHLETE_ID = '0';
export const INTERVALS_API_ORIGIN = 'https://intervals.icu';
export const INTERVALS_SETTINGS_URL = 'https://intervals.icu/settings';
const CREDENTIALS_STORAGE_KEY = 'nsm-intervals-icu-v1';

let sessionCredentials: IntervalsCredentials | null = null;

export interface IntervalsCredentials {
  athleteId: string;
  apiKey: string;
}

export type IntervalsSyncErrorCode =
  | 'missing_api_key'
  | 'no_workouts'
  | 'unauthorized'
  | 'rate_limited'
  | 'network_error'
  | 'server_error';

export type IntervalsSyncResult =
  | {
      ok: true;
      syncedCount: number;
    }
  | {
      ok: false;
      code: IntervalsSyncErrorCode;
      status?: number;
    };

export function normalizeIntervalsAthleteId(athleteId: string): string {
  const trimmed = athleteId.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_INTERVALS_ATHLETE_ID;
}

export function buildIntervalsBulkUrl(athleteId: string): string {
  const normalized = normalizeIntervalsAthleteId(athleteId);
  return `${INTERVALS_API_ORIGIN}/api/v1/athlete/${encodeURIComponent(normalized)}/events/bulk?upsert=true`;
}

function encodeUtf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export function buildIntervalsBasicAuthHeader(apiKey: string): string {
  return `Basic ${encodeUtf8ToBase64(`API_KEY:${apiKey}`)}`;
}

export async function syncWorkoutsToIntervalsIcu(params: {
  athleteId: string;
  apiKey: string;
  events: IntervalsIcuEventPayload[];
  fetchImpl?: typeof fetch;
}): Promise<IntervalsSyncResult> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return { ok: false, code: 'missing_api_key' };
  }
  if (params.events.length === 0) {
    return { ok: false, code: 'no_workouts' };
  }

  const fetchFn = params.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, code: 'network_error' };
  }

  try {
    const response = await fetchFn(buildIntervalsBulkUrl(params.athleteId), {
      method: 'POST',
      headers: {
        Authorization: buildIntervalsBasicAuthHeader(apiKey),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(params.events),
    });

    if (response.ok) {
      return { ok: true, syncedCount: params.events.length };
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, code: 'unauthorized', status: response.status };
    }
    if (response.status === 429) {
      return { ok: false, code: 'rate_limited', status: response.status };
    }
    return { ok: false, code: 'server_error', status: response.status };
  } catch {
    return { ok: false, code: 'network_error' };
  }
}

export function loadSessionIntervalsCredentials(): IntervalsCredentials | null {
  if (typeof window === 'undefined' || !sessionCredentials) return null;
  return { ...sessionCredentials };
}

export function saveSessionIntervalsCredentials(
  creds: IntervalsCredentials,
): void {
  if (typeof window === 'undefined') return;
  sessionCredentials = {
    athleteId: creds.athleteId,
    apiKey: creds.apiKey,
  };
}

export function clearSessionIntervalsCredentials(): void {
  sessionCredentials = null;
}

export function loadSavedIntervalsCredentials(): IntervalsCredentials | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CREDENTIALS_STORAGE_KEY);
    if (!raw) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      clearSavedIntervalsCredentials();
      return null;
    }
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      clearSavedIntervalsCredentials();
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.apiKey !== 'string' ||
      record.apiKey.trim().length === 0
    ) {
      clearSavedIntervalsCredentials();
      return null;
    }
    const athleteId =
      typeof record.athleteId === 'string'
        ? normalizeIntervalsAthleteId(record.athleteId)
        : DEFAULT_INTERVALS_ATHLETE_ID;
    return {
      athleteId,
      apiKey: record.apiKey,
    };
  } catch {
    return null;
  }
}

export function saveIntervalsCredentials(creds: IntervalsCredentials): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (!creds.apiKey.trim()) {
      localStorage.removeItem(CREDENTIALS_STORAGE_KEY);
      return false;
    }
    localStorage.setItem(
      CREDENTIALS_STORAGE_KEY,
      JSON.stringify({
        athleteId: normalizeIntervalsAthleteId(creds.athleteId),
        apiKey: creds.apiKey,
      }),
    );
    return true;
  } catch {
    // Ignore storage quota or private-mode errors.
    return false;
  }
}

export function clearSavedIntervalsCredentials(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(CREDENTIALS_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
