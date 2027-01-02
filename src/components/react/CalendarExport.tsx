import type { Workout } from '../../lib/custom-workouts';
import { builderText } from '../../i18n/builder';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import type { WeeklyPlan } from '../../lib/training-plans';
import { TAPER_10K, TAPER_HALF } from '../../lib/tapering';
import { getTimedMarathonWorkOptions } from '../../lib/marathon-build';
import { trackEvent } from '../../lib/analytics';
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
  getUpcomingWeekStart,
  isValidIsoDate,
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

function defaultScopeForTab(tab?: string, marathonDate?: string): ExportScope {
  if (tab === 'marathon' && marathonDate) return 'marathon_15w';
  if (tab === 'taper') return 'taper_10k';
  return '1w';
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
      onToggle={(e) => setOpen(e.currentTarget.open)}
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
  const [scope, setScope] = useState<ExportScope>(() =>
    defaultScopeForTab(tab, input.marathonDate),
  );
  const [scopeManuallySet, setScopeManuallySet] = useState(false);
  const [localStartDate, setLocalStartDate] = useState(
    () =>
      selectedWeek ??
      getUpcomingWeekStart(input.weekStart === 'sunday' ? 'sunday' : 'monday'),
  );
  const [startDateManuallySet, setStartDateManuallySet] = useState(false);
  const [startDate, setStartDate] = standalone
    ? [day, setDay]
    : [localStartDate, setLocalStartDate];
  const startLabel = standalone
    ? builderText[locale].day
    : t('export.startDate');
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
    syncRequestRef.current += 1;
    setSyncing(false);
    setSyncStatus('');
    setSyncError(null);
    return () => {
      syncRequestRef.current += 1;
    };
  }, [unit, replacements, input.datedOverrides, input.marathonWorkoutMode]);

  useEffect(() => {
    if (!standalone && !startDateManuallySet && selectedWeek) {
      setLocalStartDate((prev) => {
        if (prev !== selectedWeek) {
          syncRequestRef.current += 1;
          setSyncing(false);
          setSyncStatus('');
          setSyncError(null);
        }
        return selectedWeek;
      });
    }
  }, [standalone, selectedWeek, startDateManuallySet]);

  useEffect(() => {
    if (!scopeManuallySet) {
      const nextScope = defaultScopeForTab(tab, input.marathonDate);
      setScope((prev) => {
        if (prev !== nextScope) {
          syncRequestRef.current += 1;
          setSyncing(false);
          setIndex(0);
          setSyncStatus('');
          setSyncError(null);
        }
        return nextScope;
      });
    }
  }, [tab, input.marathonDate, scopeManuallySet]);

  useEffect(() => {
    if (scope === 'marathon_15w' && !input.marathonDate) {
      syncRequestRef.current += 1;
      setSyncing(false);
      setScope('1w');
      setIndex(0);
      setSyncStatus('');
      setSyncError(null);
    }
  }, [scope, input.marathonDate]);

  const effectiveScope: ExportScope =
    scope === 'marathon_15w' && !input.marathonDate ? '1w' : scope;
  const marathon = effectiveScope === 'marathon_15w' && input.marathonDate;
  const sundayFirst =
    input.weekStart === 'sunday' && effectiveScope !== 'marathon_15w';
  const scheduleOptions = {
    runDays: input.runDays,
    longRunDay: input.longRunDay,
    dayOrder: input.dayOrder,
  };
  const options = { locale, unit, startDate, settings: input.workoutSettings };
  const hasValidDate = isValidIsoDate(startDate);
  const valid = standalone
    ? startDate >= '1900-01-01' && hasValidDate
    : Boolean(marathon) || hasValidDate;
  const targetWeekStartDay = sundayFirst ? 0 : 1;
  const currentDay = hasValidDate
    ? new Date(startDate + 'T12:00:00').getDay()
    : targetWeekStartDay;
  const showSnap =
    !standalone &&
    !marathon &&
    hasValidDate &&
    currentDay !== targetWeekStartDay;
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
        : effectiveScope === 'taper_10k' || effectiveScope === 'taper_half'
          ? buildTaperSchedule(
              effectiveScope === 'taper_10k' ? TAPER_10K : TAPER_HALF,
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
              weeks: effectiveScope === '1w' ? 1 : 6,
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

  function snapToWeekStart() {
    if (!hasValidDate) return;
    const delta = (targetWeekStartDay - currentDay + 7) % 7;
    syncRequestRef.current += 1;
    setSyncing(false);
    setStartDate(addDays(startDate, delta));
    setStartDateManuallySet(true);
    setStatus('');
    setSyncStatus('');
    setSyncError(null);
  }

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
          scope: effectiveScope,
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
    const file = 'norwegian-singles-' + (standalone ? day : effectiveScope);
    let promptAction: SupportPromptAction | null = null;
    setStatus('');
    if (format === 'ics') {
      downloadTextFile(
        file + '.ics',
        generateIcs(sessions, { scope: effectiveScope, unit, locale }),
        'text/calendar;charset=utf-8',
      );
      setStatus(t('export.downloaded'));
      promptAction = 'calendar_download';
    } else if (format === 'csv') {
      downloadTextFile(
        file + '.csv',
        generateCsv(sessions, locale),
        'text/csv;charset=utf-8',
      );
      promptAction = 'workout_export';
    } else if (format === 'intervals_icu_all') {
      const text = generateIntervalsIcuSchedule(sessions, unit, locale);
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
        generateZwoZip(sessions, unit),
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
          generateZwo(chosen.workout, unit),
          'application/xml;charset=utf-8',
        );
        setStatus(t('export.downloadedZwo'));
        promptAction = 'workout_export';
      } else if (format === 'intervals_icu') {
        const text = generateIntervalsIcuWorkout(chosen.workout, unit);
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
    trackEvent('plan_export', { format, scope: effectiveScope, unit, locale });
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
              value={effectiveScope}
              onChange={(e) => {
                syncRequestRef.current += 1;
                setSyncing(false);
                setScope(e.target.value as ExportScope);
                setScopeManuallySet(true);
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
              value={startDate}
              aria-invalid={!valid}
              onChange={(e) => {
                syncRequestRef.current += 1;
                setSyncing(false);
                setStartDate(e.target.value);
                setStartDateManuallySet(true);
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
          {valid ? actions : <p role="alert">{t('export.invalidDate')}</p>}
        </>
      ) : valid && sessions.length > 0 ? (
        <div className="calendar-range">
          <strong>{dateRange}</strong>
          {showSnap && (
            <button
              type="button"
              className="calendar-snap"
              onClick={snapToWeekStart}
            >
              {t(sundayFirst ? 'export.snapSunday' : 'export.snapMonday')}
            </button>
          )}
        </div>
      ) : (
        <p role="alert">{t('export.invalidDate')}</p>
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
      <div role="status" aria-live="polite">
        {status}
      </div>
    </div>
  );
}
