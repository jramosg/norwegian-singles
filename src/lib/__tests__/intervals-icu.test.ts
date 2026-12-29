import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildIntervalsBasicAuthHeader,
  buildIntervalsBulkUrl,
  clearSavedIntervalsCredentials,
  clearSessionIntervalsCredentials,
  DEFAULT_INTERVALS_ATHLETE_ID,
  loadSavedIntervalsCredentials,
  loadSessionIntervalsCredentials,
  normalizeIntervalsAthleteId,
  saveIntervalsCredentials,
  saveSessionIntervalsCredentials,
  syncWorkoutsToIntervalsIcu,
} from '../intervals-icu';
import type { IntervalsIcuEventPayload } from '../workout-export';

const SAMPLE_EVENTS: IntervalsIcuEventPayload[] = [
  {
    category: 'WORKOUT',
    start_date_local: '2026-12-28T00:00:00',
    type: 'Run',
    name: 'Easy run · 45 min',
    description: 'Main Set\n- 45m 5:26-5:45/km Pace intensity=active',
    external_id: 'nsm-2026-12-28-0',
  },
];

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
      return store.has(key) ? store.get(key)! : null;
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

afterEach(() => {
  clearSessionIntervalsCredentials();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Intervals.icu URL and Basic Auth helpers', () => {
  it('defaults empty or whitespace athlete IDs to 0', () => {
    expect(normalizeIntervalsAthleteId('')).toBe(DEFAULT_INTERVALS_ATHLETE_ID);
    expect(normalizeIntervalsAthleteId('   ')).toBe('0');
    expect(normalizeIntervalsAthleteId(' i123456 ')).toBe('i123456');
  });

  it('builds the bulk upsert endpoint URL with encoded athlete ID', () => {
    expect(buildIntervalsBulkUrl('')).toBe(
      'https://intervals.icu/api/v1/athlete/0/events/bulk?upsert=true',
    );
    expect(buildIntervalsBulkUrl('i123456')).toBe(
      'https://intervals.icu/api/v1/athlete/i123456/events/bulk?upsert=true',
    );
  });

  it('encodes HTTP Basic auth with API_KEY username', () => {
    const header = buildIntervalsBasicAuthHeader('secret-key-123');
    expect(header.startsWith('Basic ')).toBe(true);
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    expect(decoded).toBe('API_KEY:secret-key-123');
  });
});

describe('syncWorkoutsToIntervalsIcu', () => {
  it('posts a single bulk upsert request with Basic auth and returns synced count', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify([{ id: 1 }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: 'i123456',
      apiKey: 'my-secret-key',
      events: SAMPLE_EVENTS,
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({ ok: true, syncedCount: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://intervals.icu/api/v1/athlete/i123456/events/bulk?upsert=true',
    );
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      Authorization: buildIntervalsBasicAuthHeader('my-secret-key'),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    });
    expect(init?.body).toBe(JSON.stringify(SAMPLE_EVENTS));
  });

  it('returns missing_api_key without calling fetch when API key is blank', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: '0',
      apiKey: '   ',
      events: SAMPLE_EVENTS,
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({ ok: false, code: 'missing_api_key' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns no_workouts without calling fetch when event list is empty', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: '0',
      apiKey: 'key-123',
      events: [],
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({ ok: false, code: 'no_workouts' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('classifies 401 and 403 responses as unauthorized', async () => {
    for (const status of [401, 403]) {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response('Unauthorized', { status }));
      const result = await syncWorkoutsToIntervalsIcu({
        athleteId: '0',
        apiKey: 'wrong-key',
        events: SAMPLE_EVENTS,
        fetchImpl: fetchMock,
      });
      expect(result).toEqual({ ok: false, code: 'unauthorized', status });
    }
  });

  it('classifies 429 responses as rate_limited', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('Too Many Requests', { status: 429 }));
    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: '0',
      apiKey: 'key-123',
      events: SAMPLE_EVENTS,
      fetchImpl: fetchMock,
    });
    expect(result).toEqual({ ok: false, code: 'rate_limited', status: 429 });
  });

  it('classifies 5xx responses as server_error', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('Server Error', { status: 502 }));
    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: '0',
      apiKey: 'key-123',
      events: SAMPLE_EVENTS,
      fetchImpl: fetchMock,
    });
    expect(result).toEqual({ ok: false, code: 'server_error', status: 502 });
  });

  it('classifies network or CORS fetch rejections as network_error', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await syncWorkoutsToIntervalsIcu({
      athleteId: '0',
      apiKey: 'key-123',
      events: SAMPLE_EVENTS,
      fetchImpl: fetchMock,
    });
    expect(result).toEqual({ ok: false, code: 'network_error' });
  });
});

describe('Intervals.icu opt-in browser storage helpers', () => {
  it('returns null when nothing is saved, saves on opt-in, and wipes on clear', () => {
    vi.stubGlobal('localStorage', createMemoryStorage());

    expect(loadSavedIntervalsCredentials()).toBeNull();

    saveIntervalsCredentials({ athleteId: ' i999 ', apiKey: 'secret-abc' });
    expect(loadSavedIntervalsCredentials()).toEqual({
      athleteId: 'i999',
      apiKey: 'secret-abc',
    });

    clearSavedIntervalsCredentials();
    expect(loadSavedIntervalsCredentials()).toBeNull();
  });

  it('clears corrupt or empty storage safely', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    storage.setItem('nsm-intervals-icu-v1', '{not-json');
    expect(loadSavedIntervalsCredentials()).toBeNull();
    expect(storage.getItem('nsm-intervals-icu-v1')).toBeNull();

    storage.setItem(
      'nsm-intervals-icu-v1',
      JSON.stringify({ athleteId: '0', apiKey: '   ' }),
    );
    expect(loadSavedIntervalsCredentials()).toBeNull();
    expect(storage.getItem('nsm-intervals-icu-v1')).toBeNull();
  });

  it('retains unsaved credentials in browser session memory across remounts until cleared', () => {
    vi.stubGlobal('window', {});
    expect(loadSessionIntervalsCredentials()).toBeNull();

    saveSessionIntervalsCredentials({ athleteId: 'i42', apiKey: 'temp-key' });
    expect(loadSessionIntervalsCredentials()).toEqual({
      athleteId: 'i42',
      apiKey: 'temp-key',
    });

    clearSessionIntervalsCredentials();
    expect(loadSessionIntervalsCredentials()).toBeNull();
  });
});
