import type { Workout } from '../../lib/custom-workouts';
import { parseIsoDate } from '../../lib/marathon-build';
import { builderText } from '../../i18n/builder';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import type { WeeklyPlan } from '../../lib/training-plans';
import { TAPER_10K, TAPER_HALF } from '../../lib/tapering';
import { gear } from '../../lib/affiliate';
import { getTimedMarathonWorkOptions } from '../../lib/marathon-build';
import { trackEvent } from '../../lib/analytics';
import { buildPlanUrl } from '../../lib/plan-url';
import {
  triggerSupportPrompt,
  type SupportPromptAction,
} from '../../lib/support-prompt';
import {
  clearSavedIntervalsCredentials,
  clearSessionIntervalsCredentials,
  DEFAULT_INTERVALS_ATHLETE_ID,
  INTERVALS_SETTINGS_URL,
  loadSavedIntervalsCredentials,
  loadSessionIntervalsCredentials,
  saveIntervalsCredentials,
  saveSessionIntervalsCredentials,
  syncWorkoutsToIntervalsIcu,
  type IntervalsSyncErrorCode,
} from '../../lib/intervals-icu';
import {
  addDays,
  scheduleWorkout,
  buildIntervalsIcuEvents,
  buildMarathonSchedule,
  buildTaperSchedule,
  buildWeeklySchedule,
  buildWorkoutEntryFilename,
  downloadBinaryFile,
  downloadTextFile,
  generateCsv,
  generateFitWorkout,
  generateFitZip,
  generateIcs,
  generateIntervalsIcuSchedule,
  generateIntervalsIcuWorkout,
  generateZwo,
  generateZwoZip,
  getUpcomingMonday,
  type ExportScope,
  type ExportFormat,
} from '../../lib/workout-export';
import './CalendarExport.css';

type Props = (
  | {
      weekly: WeeklyPlan;
      standalone?: never;
      day?: never;
      setDay?: never;
      tab: string;
    }
  | {
      standalone: Workout;
      day: string;
      setDay: (value: string) => void;
      weekly?: never;
      tab?: never;
    }
) & {
  locale: Locale;
  paces: TrainingPaces;
  unit: Unit;
  input: UserInput;
  defaultOpen?: boolean;
  replacements?: import('../../lib/custom-workouts').Replacements;
  selectedWeek?: string;
};

interface SyncCredentialState {
  athleteId: string;
  apiKey: string;
  remember: boolean;
  hasSavedCredentials: boolean;
  setAthleteId: (value: string) => void;
  setApiKey: (value: string) => void;
  setRemember: (checked: boolean) => void;
  forgetKey: () => void;
}

export default function CalendarExport(props: Props) {
  const [open, setOpen] = useState(Boolean(props.defaultOpen));
  const [athleteId, setAthleteIdState] = useState(DEFAULT_INTERVALS_ATHLETE_ID);
  const [apiKey, setApiKeyState] = useState('');
  const [remember, setRememberState] = useState(false);
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);
  const t = useTranslations(props.locale);

  useEffect(() => {
    const saved = loadSavedIntervalsCredentials();
    if (saved) {
      setAthleteIdState(saved.athleteId);
      setApiKeyState(saved.apiKey);
      setRememberState(true);
      setHasSavedCredentials(true);
      saveSessionIntervalsCredentials(saved);
      return;
    }
    const inMemory = loadSessionIntervalsCredentials();
    if (inMemory) {
      setAthleteIdState(inMemory.athleteId);
      setApiKeyState(inMemory.apiKey);
    }
  }, []);

  function setAthleteId(value: string) {
    setAthleteIdState(value);
    saveSessionIntervalsCredentials({ athleteId: value, apiKey });
    if (remember && apiKey.trim()) {
      setHasSavedCredentials(
        saveIntervalsCredentials({ athleteId: value, apiKey }),
      );
    }
  }

  function setApiKey(value: string) {
    setApiKeyState(value);
    saveSessionIntervalsCredentials({ athleteId, apiKey: value });
    if (remember) {
      if (value.trim()) {
        setHasSavedCredentials(
          saveIntervalsCredentials({ athleteId, apiKey: value }),
        );
      } else {
        clearSavedIntervalsCredentials();
        setHasSavedCredentials(false);
      }
    }
  }

  function setRemember(checked: boolean) {
    setRememberState(checked);
    if (checked) {
      if (apiKey.trim()) {
        setHasSavedCredentials(saveIntervalsCredentials({ athleteId, apiKey }));
      }
    } else {
      clearSavedIntervalsCredentials();
      setHasSavedCredentials(false);
    }
  }

  function forgetKey() {
    clearSavedIntervalsCredentials();
    clearSessionIntervalsCredentials();
    setAthleteIdState(DEFAULT_INTERVALS_ATHLETE_ID);
    setApiKeyState('');
    setRememberState(false);
    setHasSavedCredentials(false);
  }

  const credentials: SyncCredentialState = {
    athleteId,
    apiKey,
    remember,
    hasSavedCredentials,
    setAthleteId,
    setApiKey,
    setRemember,
    forgetKey,
  };

  return (
    <details
      className="calendar-export"
      open={open}
      onToggle={(e) => {
        const nextOpen = e.currentTarget.open;
        if (nextOpen && !open) {
          trackEvent('export_drawer_open', {
            tab: props.tab,
            locale: props.locale,
          });
        }
        setOpen(nextOpen);
      }}
    >
      <summary>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" />
        </svg>
        <span>{t('export.button')}</span>
        {!props.standalone && (
          <span className="calendar-export-badge">
            {t('export.includesPaceRanges')}
          </span>
        )}
      </summary>
      {open && <Options {...props} credentials={credentials} />}
    </details>
  );
}

interface SyncErrorState {
  message: string;
  showFallback: boolean;
}

function Options({
  locale,
  standalone,
  day,
  setDay,
  weekly,
  paces,
  unit,
  input,
  tab,
  replacements,
  selectedWeek,
  credentials,
}: Props & { credentials: SyncCredentialState }) {
  const t = useTranslations(locale);
  const athleteIdInputId = useId();
  const apiKeyInputId = useId();
  const [scope, setScope] = useState<ExportScope>(
    tab === 'marathon' ? 'marathon_15w' : tab === 'taper' ? 'taper_10k' : '1w',
  );

  const [monday, setMonday] = useState(() =>
    selectedWeek && input.weekStart !== 'sunday'
      ? selectedWeek
      : getUpcomingMonday(),
  );
  const [sunday, setSunday] = useState(() =>
    selectedWeek && input.weekStart === 'sunday'
      ? selectedWeek
      : addDays(monday, new Date().getDay() === 1 ? 6 : -1),
  );
  const sundayFirst = input.weekStart === 'sunday' && scope !== 'marathon_15w';
  const [startDate, setStart] = standalone
    ? [day, setDay]
    : sundayFirst
      ? [sunday, setSunday]
      : [monday, setMonday];
  const startLabel = standalone
    ? builderText[locale].day
    : t(sundayFirst ? 'export.startSunday' : 'export.startMonday');
  const [mode, setMode] = useState<'all' | 'single'>(
    standalone ? 'single' : 'all',
  );
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [syncError, setSyncError] = useState<SyncErrorState | null>(null);
  const syncRequestRef = useRef(0);
  const inFlightSyncRef = useRef(0);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
  }, []);

  useEffect(() => {
    if (status) {
      window.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
    }
  }, [status]);

  useEffect(() => {
    syncRequestRef.current += 1;
    setSyncing(false);
    setSyncStatus('');
    setSyncError(null);
    return () => {
      syncRequestRef.current += 1;
    };
  }, [unit, replacements, input.datedOverrides, input.marathonWorkoutMode]);

  const watchItem = gear.find((g) => g.key === 'coros-pace4');
  const strapItem = gear.find((g) => g.key === 'polar-h10');
  const gearPicks = [
    watchItem && { item: watchItem, role: t('export.gearWatchRole') },
    strapItem && { item: strapItem, role: t('export.gearStrapRole') },
  ].filter((p): p is { item: NonNullable<typeof watchItem>; role: string } =>
    Boolean(p),
  );
  const marathon = scope === 'marathon_15w' && input.marathonDate;
  const scheduleOptions = {
    runDays: input.runDays,
    longRunDay: input.longRunDay,
    dayOrder: input.dayOrder,
  };
  const options = { locale, unit, startDate, settings: input.workoutSettings };
  const valid = standalone
    ? day >= '1900-01-01' && !!parseIsoDate(day)
    : marathon ||
      (startDate &&
        new Date(startDate + 'T12:00:00').getDay() === (sundayFirst ? 0 : 1));
  const sessions = !valid
    ? []
    : standalone
      ? [scheduleWorkout(standalone, paces, unit, locale, day)]
      : marathon
        ? buildMarathonSchedule(paces, {
            locale,
            unit,
            settings: input.workoutSettings,
            marathonWeeks: input.marathonWeeks,
            marathonDate: marathon,
            timedWork: getTimedMarathonWorkOptions(input, paces),
            scheduleOptions,
          })
        : scope === 'taper_10k' || scope === 'taper_half'
          ? buildTaperSchedule(
              scope === 'taper_10k' ? TAPER_10K : TAPER_HALF,
              weekly,
              paces,
              {
                ...options,
                scheduleOptions,
              },
            )
          : buildWeeklySchedule(weekly, paces, {
              ...options,
              replacements,
              datedOverrides: input.datedOverrides,
              weeks: scope === '1w' ? 1 : 6,
            });
  const workouts = sessions.filter((s) => s.workout);
  const intervalsEvents = valid
    ? buildIntervalsIcuEvents(sessions, { unit })
    : [];
  const chosen = workouts[index] ?? workouts[0];
  const date = (iso: string) =>
    new Date(iso + 'T12:00:00').toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const dateRange =
    sessions.length > 0
      ? `${date(sessions[0].date)} - ${date(sessions[sessions.length - 1].date)}`
      : '';
  const intervalsDateRange =
    workouts.length > 0
      ? `${date(workouts[0].date)} - ${date(workouts[workouts.length - 1].date)}`
      : dateRange;

  function formatSyncError(
    code: IntervalsSyncErrorCode,
    httpStatus?: number,
  ): SyncErrorState {
    if (code === 'missing_api_key') {
      return {
        message: t('export.intervalsErrorMissingKey'),
        showFallback: false,
      };
    }
    if (code === 'unauthorized') {
      return {
        message: t('export.intervalsErrorUnauthorized'),
        showFallback: true,
      };
    }
    if (code === 'rate_limited') {
      return {
        message: t('export.intervalsErrorRateLimited'),
        showFallback: true,
      };
    }
    if (code === 'network_error') {
      return {
        message: t('export.intervalsErrorNetwork'),
        showFallback: true,
      };
    }
    return {
      message: t('export.intervalsErrorGeneric').replace(
        '{status}',
        String(httpStatus ?? 'error'),
      ),
      showFallback: true,
    };
  }

  async function handleIntervalsSync() {
    const requestId = ++syncRequestRef.current;
    inFlightSyncRef.current += 1;
    setSyncStatus('');
    setSyncError(null);
    setSyncing(true);

    try {
      const result = await syncWorkoutsToIntervalsIcu({
        athleteId: credentials.athleteId,
        apiKey: credentials.apiKey,
        events: intervalsEvents,
      });

      if (requestId !== syncRequestRef.current) return;

      if (result.ok) {
        setSyncStatus(
          standalone
            ? builderText[locale].sent + ' · ' + date(day)
            : t('export.intervalsSyncSuccess')
                .replace('{count}', String(result.syncedCount))
                .replace('{range}', intervalsDateRange),
        );
        trackEvent('plan_export', {
          format: 'intervals_icu_sync',
          scope,
          unit,
          locale,
        });
        triggerSupportPrompt('intervals_sync');
        return;
      }

      setSyncError(formatSyncError(result.code, result.status));
    } finally {
      inFlightSyncRef.current = Math.max(0, inFlightSyncRef.current - 1);
      if (inFlightSyncRef.current === 0) {
        setSyncing(false);
      }
    }
  }

  function handleForgetKey() {
    syncRequestRef.current += 1;
    setSyncing(false);
    credentials.forgetKey();
    setShowKey(false);
    setSyncError(null);
    setSyncStatus(t('export.intervalsKeyForgotten'));
  }

  async function save(format: ExportFormat) {
    const file = 'norwegian-singles-' + (standalone ? day : scope);
    const planUrl = buildPlanUrl(locale, { ...input, unit });
    let promptAction: SupportPromptAction | null = null;
    setStatus('');
    if (format === 'ics') {
      downloadTextFile(
        file + '.ics',
        generateIcs(sessions, { scope, unit, locale, planUrl }),
        'text/calendar;charset=utf-8',
      );
      setStatus(t('export.downloaded'));
      promptAction = 'calendar_download';
    } else if (format === 'csv') {
      downloadTextFile(
        file + '.csv',
        generateCsv(sessions, locale, { planUrl }),
        'text/csv;charset=utf-8',
      );
      setStatus(t('export.downloadedCsv'));
      promptAction = 'workout_export';
    } else if (format === 'intervals_icu_all') {
      const text = generateIntervalsIcuSchedule(sessions, unit, locale, {
        planUrl,
      });
      try {
        await navigator.clipboard.writeText(text);
        setStatus(t('export.copied'));
      } catch {
        downloadTextFile(
          file + '-intervals.txt',
          text,
          'text/plain;charset=utf-8',
        );
        setStatus(t('export.downloadedTxt'));
      }
      promptAction = 'intervals_copy';
    } else if (format === 'fit_zip' && workouts.length > 0) {
      downloadBinaryFile(
        file + '-fit.zip',
        generateFitZip(sessions),
        'application/zip',
      );
      setStatus(t('export.downloadedZip'));
      promptAction = 'workout_export';
    } else if (format === 'zwo_zip' && workouts.length > 0) {
      downloadBinaryFile(
        file + '-zwo.zip',
        generateZwoZip(sessions, unit, { planUrl }),
        'application/zip',
      );
      setStatus(t('export.downloadedZip'));
      promptAction = 'workout_export';
    } else if (chosen?.workout) {
      if (format === 'fit') {
        downloadBinaryFile(
          buildWorkoutEntryFilename(chosen, 'fit'),
          generateFitWorkout(chosen.workout),
          'application/vnd.ant.fit',
        );
        setStatus(t('export.downloadedFit'));
        promptAction = 'workout_export';
      } else if (format === 'zwo') {
        downloadTextFile(
          buildWorkoutEntryFilename(chosen, 'zwo'),
          generateZwo(chosen.workout, unit, { planUrl }),
          'application/xml;charset=utf-8',
        );
        setStatus(t('export.downloadedZwo'));
        promptAction = 'workout_export';
      } else if (format === 'intervals_icu') {
        const text = generateIntervalsIcuWorkout(chosen.workout, unit, {
          planUrl,
        });
        try {
          await navigator.clipboard.writeText(text);
          setStatus(t('export.copied'));
        } catch {
          downloadTextFile(file + '.txt', text, 'text/plain;charset=utf-8');
          setStatus(t('export.downloadedTxt'));
        }
        promptAction = 'intervals_copy';
      }
    }
    trackEvent('plan_export', { format, scope, unit, locale });
    if (promptAction) {
      triggerSupportPrompt(promptAction);
    }
  }
  const actions = (
    <div className="calendar-other">
      {mode === 'all' && workouts.length > 0 && (
        <>
          <button type="button" onClick={() => save('intervals_icu_all')}>
            {t('export.intervalsAll')}
          </button>
          <button type="button" onClick={() => save('fit_zip')}>
            {t('export.downloadFitZip')}
          </button>
          <button type="button" onClick={() => save('zwo_zip')}>
            {t('export.downloadZwoZip')}
          </button>
        </>
      )}
      {mode === 'single' && chosen && (
        <>
          <button type="button" onClick={() => save('intervals_icu')}>
            {t('export.intervalsText')}
          </button>
          <button type="button" onClick={() => save('fit')}>
            {t('export.downloadFit')}
          </button>
          <button type="button" onClick={() => save('zwo')}>
            {t('export.downloadZwo')}
          </button>
        </>
      )}
      <button type="button" onClick={() => save('csv')}>
        {t('export.downloadCsv')}
      </button>
    </div>
  );
  return (
    <div className="calendar-body" onChange={() => setStatus('')}>
      <div className="calendar-fields">
        {!standalone && (
          <label>
            {t('export.horizon')}
            <select
              value={scope}
              onChange={(e) => {
                syncRequestRef.current += 1;
                setSyncing(false);
                setScope(e.target.value as ExportScope);
                setIndex(0);
                setSyncStatus('');
                setSyncError(null);
              }}
            >
              <option value="1w">{t('export.scope1w')}</option>
              <option value="6w">{t('export.scope6w')}</option>
              {input.marathonDate && (
                <option value="marathon_15w">
                  {t('marathon.calendarName')}
                </option>
              )}
              <option value="taper_10k">{t('export.scopeTaper10k')}</option>
              <option value="taper_half">{t('export.scopeTaperHalf')}</option>
            </select>
          </label>
        )}
        {!marathon && (
          <label>
            {startLabel}
            <input
              type="date"
              required
              min={sundayFirst ? '1900-01-07' : '1900-01-01'}
              step={standalone ? 1 : 7}
              value={startDate}
              aria-invalid={!valid}
              onChange={(e) => {
                syncRequestRef.current += 1;
                setSyncing(false);
                setStart(e.target.value);
                setSyncStatus('');
                setSyncError(null);
              }}
            />
          </label>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!valid}
          onClick={() => save('ics')}
        >
          {t('export.downloadIcs')}
        </button>
      </div>
      {standalone ? (
        <>
          <p>{builderText[locale].sync}</p>
          {valid && actions}
        </>
      ) : valid ? (
        <p>
          <strong>{dateRange}</strong>
        </p>
      ) : (
        <p role="alert">{startLabel}</p>
      )}
      {!standalone && <p>{t('export.help')}</p>}
      {valid && (
        <section
          className="intervals-sync"
          aria-labelledby={`${athleteIdInputId}-heading`}
        >
          <h3
            id={`${athleteIdInputId}-heading`}
            className="intervals-sync-title"
          >
            {t('export.intervalsSyncTitle')}
          </h3>
          <p className="intervals-sync-desc">{t('export.intervalsSyncDesc')}</p>
          <div className="intervals-sync-grid">
            <div className="intervals-field">
              <label htmlFor={athleteIdInputId}>
                {t('export.intervalsAthleteId')}
              </label>
              <input
                id={athleteIdInputId}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={DEFAULT_INTERVALS_ATHLETE_ID}
                value={credentials.athleteId}
                aria-describedby={`${athleteIdInputId}-hint`}
                onChange={(e) => {
                  credentials.setAthleteId(e.target.value);
                  setSyncError(null);
                  setSyncStatus('');
                }}
              />
              <span
                id={`${athleteIdInputId}-hint`}
                className="intervals-field-hint"
              >
                {t('export.intervalsAthleteIdHint')}
              </span>
            </div>
            <div className="intervals-field">
              <label htmlFor={apiKeyInputId}>
                {t('export.intervalsApiKey')}
              </label>
              <div className="intervals-key-wrap">
                <input
                  id={apiKeyInputId}
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('export.intervalsApiKeyPlaceholder')}
                  value={credentials.apiKey}
                  onChange={(e) => {
                    credentials.setApiKey(e.target.value);
                    setSyncError(null);
                    setSyncStatus('');
                  }}
                />
                <button
                  type="button"
                  className="intervals-key-toggle"
                  onClick={() => setShowKey((prev) => !prev)}
                >
                  {t(
                    showKey
                      ? 'export.intervalsHideKey'
                      : 'export.intervalsShowKey',
                  )}
                </button>
              </div>
            </div>
          </div>
          <div className="intervals-sync-meta">
            <div className="intervals-sync-storage">
              <label className="intervals-remember-label">
                <input
                  type="checkbox"
                  checked={credentials.remember}
                  onChange={(e) => credentials.setRemember(e.target.checked)}
                />
                <span>{t('export.intervalsRememberKey')}</span>
              </label>
              {(credentials.hasSavedCredentials ||
                credentials.apiKey.length > 0) && (
                <button
                  type="button"
                  className="intervals-forget-btn"
                  onClick={handleForgetKey}
                >
                  {t('export.intervalsForgetKey')}
                </button>
              )}
            </div>
            <a
              className="intervals-find-key"
              href={INTERVALS_SETTINGS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('export.intervalsFindKey')}
            </a>
          </div>
          <div className="intervals-sync-footer">
            <p className="intervals-sync-preview">
              {standalone
                ? standalone.name + ' · ' + date(day)
                : t('export.intervalsPreview')
                    .replace('{count}', String(intervalsEvents.length))
                    .replace('{range}', intervalsDateRange)}
            </p>
            <button
              type="button"
              className="btn btn-primary intervals-sync-btn"
              disabled={syncing || intervalsEvents.length === 0}
              onClick={handleIntervalsSync}
            >
              {syncing
                ? t('export.intervalsSyncing')
                : standalone
                  ? builderText[locale].send
                  : t('export.intervalsSyncButton').replace(
                      '{count}',
                      String(intervalsEvents.length),
                    )}
            </button>
          </div>
          <div
            role="status"
            aria-live="polite"
            className="intervals-sync-status"
          >
            {syncStatus}
          </div>
          {syncError && (
            <div role="alert" className="intervals-sync-error">
              <p>{syncError.message}</p>
              {syncError.showFallback && (
                <div className="intervals-sync-fallback">
                  <span>{t('export.intervalsFallbackHint')}</span>
                  <button
                    type="button"
                    onClick={() => save('intervals_icu_all')}
                  >
                    {t('export.intervalsAll')}
                  </button>
                  {workouts.length > 0 && (
                    <button type="button" onClick={() => save('fit_zip')}>
                      {t('export.downloadFitZip')}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {valid && !standalone && (
        <details>
          <summary>{t('export.more')}</summary>
          {workouts.length > 0 && (
            <div
              className="calendar-mode"
              role="group"
              aria-label={t('export.mode')}
            >
              <button
                type="button"
                aria-pressed={mode === 'all'}
                onClick={() => {
                  setMode('all');
                  setStatus('');
                }}
              >
                {t('export.modeAll')}
              </button>
              <button
                type="button"
                aria-pressed={mode === 'single'}
                onClick={() => {
                  setMode('single');
                  setStatus('');
                }}
              >
                {t('export.modeSingle')}
              </button>
            </div>
          )}
          {mode === 'single' && chosen && (
            <label>
              {t('export.session')}
              <select
                value={workouts[index] ? index : 0}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {workouts.map((s, i) => (
                  <option key={i} value={i}>
                    {date(s.date)} · {s.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {actions}
        </details>
      )}
      <div role="status" aria-live="polite" className="calendar-status-region">
        {status && (
          <div
            className="calendar-post-export"
            data-monetization-block="export-support"
            data-placement="export-post-save"
          >
            <div className="calendar-post-export-info">
              <span className="calendar-post-export-check" aria-hidden="true">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <div className="calendar-post-export-copy">
                <strong>{status}</strong>
                <span>{t('export.supportSub')}</span>
              </div>
            </div>
            <a
              className="calendar-support-btn"
              href="https://buymeacoffee.com/jramosg"
              target="_blank"
              rel="noopener noreferrer"
              data-monetization="support"
              data-placement="export-post-save"
              data-item="buy-me-a-coffee"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                <line x1="6" y1="2" x2="6" y2="4" />
                <line x1="10" y1="2" x2="10" y2="4" />
                <line x1="14" y1="2" x2="14" y2="4" />
              </svg>
              <span>{t('support.floatingButton')}</span>
            </a>
          </div>
        )}
      </div>
      {gearPicks.length > 0 && (
        <aside
          className="calendar-gear-shelf"
          aria-label={t('export.gearTitle')}
          data-monetization-block="export-gear"
          data-placement="export-drawer"
        >
          <div className="calendar-gear-header">
            <span className="calendar-gear-title">{t('export.gearTitle')}</span>
            <small className="calendar-gear-paid">{t('export.gearPaid')}</small>
          </div>
          <div className="calendar-gear-grid">
            {gearPicks.map(({ item, role }) => (
              <a
                key={item.key}
                className="calendar-gear-card"
                href={item.link}
                target="_blank"
                rel="sponsored nofollow noopener noreferrer"
                data-monetization="affiliate"
                data-placement="export-drawer"
                data-item={item.key}
              >
                <span className="calendar-gear-icon" aria-hidden="true">
                  {item.icon === 'watch' ? (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="6" />
                      <polyline points="12 10 12 12 13 13" />
                      <path d="m16.13 7.66-.81-4.05a2 2 0 0 0-2-1.61h-2.68a2 2 0 0 0-2 1.61l-.78 4.05" />
                      <path d="m7.88 16.36.8 4a2 2 0 0 0 2 1.61h2.72a2 2 0 0 0 2-1.61l.81-4.05" />
                    </svg>
                  ) : (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                      <path d="M7 10h2.5l1.5-3 2 6 1.5-3H17" />
                    </svg>
                  )}
                </span>
                <span className="calendar-gear-copy">
                  <strong>{item.title}</strong>
                  <em>{role}</em>
                </span>
              </a>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
