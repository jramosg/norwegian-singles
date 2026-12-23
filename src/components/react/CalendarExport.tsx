import { useEffect, useState } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import type { WeeklyPlan } from '../../lib/training-plans';
import { TAPER_10K, TAPER_HALF } from '../../lib/tapering';
import { trackEvent } from '../../lib/analytics';
import {
  addDays,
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

interface Props {
  locale: Locale;
  weekly: WeeklyPlan;
  paces: TrainingPaces;
  unit: Unit;
  input: UserInput;
  tab: string;
}

function defaultScopeForTab(tab: string, marathonDate?: string): ExportScope {
  if (tab === 'marathon' && marathonDate) return 'marathon_15w';
  if (tab === 'taper') return 'taper_10k';
  return '1w';
}

export default function CalendarExport(props: Props) {
  const [open, setOpen] = useState(false);
  const t = useTranslations(props.locale);
  return (
    <details
      className="calendar-export"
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
        <span className="calendar-export-badge">
          {t('export.includesPaceRanges')}
        </span>
      </summary>
      {open && <Options {...props} />}
    </details>
  );
}

function Options({ locale, weekly, paces, unit, input, tab }: Props) {
  const t = useTranslations(locale);
  const [scope, setScope] = useState<ExportScope>(() =>
    defaultScopeForTab(tab, input.marathonDate),
  );
  const [scopeManuallySet, setScopeManuallySet] = useState(false);
  const [startDate, setStartDate] = useState(() =>
    getUpcomingWeekStart(input.weekStart === 'sunday' ? 'sunday' : 'monday'),
  );
  const [mode, setMode] = useState<'all' | 'single'>('all');
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!scopeManuallySet) {
      const nextScope = defaultScopeForTab(tab, input.marathonDate);
      setScope((prev) => {
        if (prev !== nextScope) {
          setIndex(0);
        }
        return nextScope;
      });
    }
  }, [tab, input.marathonDate, scopeManuallySet]);

  useEffect(() => {
    if (scope === 'marathon_15w' && !input.marathonDate) {
      setScope('1w');
      setIndex(0);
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
  const options = { locale, unit, startDate };
  const hasValidDate = isValidIsoDate(startDate);
  const valid = Boolean(marathon) || hasValidDate;
  const targetWeekStartDay = sundayFirst ? 0 : 1;
  const currentDay = hasValidDate
    ? new Date(startDate + 'T12:00:00').getDay()
    : targetWeekStartDay;
  const showSnap =
    !marathon && hasValidDate && currentDay !== targetWeekStartDay;
  const sessions = !valid
    ? []
    : marathon
      ? buildMarathonSchedule(paces, {
          locale,
          unit,
          weeklyHours: input.weeklyHours,
          marathonWeeks: input.marathonWeeks,
          marathonDate: marathon,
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
            weeks: effectiveScope === '1w' ? 1 : 6,
          });
  const workouts = sessions.filter((s) => s.workout);
  const chosen = workouts[index] ?? workouts[0];
  const date = (iso: string) =>
    new Date(iso + 'T12:00:00').toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  function snapToWeekStart() {
    if (!hasValidDate) return;
    const delta = (targetWeekStartDay - currentDay + 7) % 7;
    setStartDate(addDays(startDate, delta));
    setStatus('');
  }
  async function save(format: ExportFormat) {
    const file = 'norwegian-singles-' + effectiveScope;
    setStatus('');
    if (format === 'ics') {
      downloadTextFile(
        file + '.ics',
        generateIcs(sessions, { scope: effectiveScope, unit, locale }),
        'text/calendar;charset=utf-8',
      );
      setStatus(t('export.downloaded'));
    } else if (format === 'csv') {
      downloadTextFile(
        file + '.csv',
        generateCsv(sessions, locale),
        'text/csv;charset=utf-8',
      );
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
    } else if (format === 'fit_zip' && workouts.length > 0) {
      downloadBinaryFile(
        file + '-fit.zip',
        generateFitZip(sessions),
        'application/zip',
      );
      setStatus(t('export.downloadedZip'));
    } else if (format === 'zwo_zip' && workouts.length > 0) {
      downloadBinaryFile(
        file + '-zwo.zip',
        generateZwoZip(sessions, unit),
        'application/zip',
      );
      setStatus(t('export.downloadedZip'));
    } else if (chosen?.workout) {
      if (format === 'fit') {
        downloadBinaryFile(
          buildWorkoutEntryFilename(chosen, 'fit'),
          generateFitWorkout(chosen.workout),
          'application/vnd.ant.fit',
        );
        setStatus(t('export.downloadedFit'));
      } else if (format === 'zwo') {
        downloadTextFile(
          buildWorkoutEntryFilename(chosen, 'zwo'),
          generateZwo(chosen.workout, unit),
          'application/xml;charset=utf-8',
        );
        setStatus(t('export.downloadedZwo'));
      } else if (format === 'intervals_icu') {
        const text = generateIntervalsIcuWorkout(chosen.workout, unit);
        try {
          await navigator.clipboard.writeText(text);
          setStatus(t('export.copied'));
        } catch {
          downloadTextFile(file + '.txt', text, 'text/plain;charset=utf-8');
          setStatus(t('export.downloadedTxt'));
        }
      }
    }
    trackEvent('plan_export', { format, scope: effectiveScope, unit, locale });
  }
  return (
    <div className="calendar-body" onChange={() => setStatus('')}>
      <div className="calendar-fields">
        <label>
          {t('export.horizon')}
          <select
            value={effectiveScope}
            onChange={(e) => {
              setScope(e.target.value as ExportScope);
              setScopeManuallySet(true);
              setIndex(0);
            }}
          >
            <option value="1w">{t('export.scope1w')}</option>
            <option value="6w">{t('export.scope6w')}</option>
            {input.marathonDate && (
              <option value="marathon_15w">{t('marathon.calendarName')}</option>
            )}
            <option value="taper_10k">{t('export.scopeTaper10k')}</option>
            <option value="taper_half">{t('export.scopeTaperHalf')}</option>
          </select>
        </label>
        {!marathon && (
          <label>
            {t('export.startDate')}
            <input
              type="date"
              required
              value={startDate}
              aria-invalid={!valid}
              onChange={(e) => setStartDate(e.target.value)}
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
      {valid && sessions.length > 0 ? (
        <div className="calendar-range">
          <strong>
            {date(sessions[0].date)} –{' '}
            {date(sessions[sessions.length - 1].date)}
          </strong>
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
      <p>{t('export.help')}</p>
      {valid && (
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
        </details>
      )}
      <div role="status">{status}</div>
    </div>
  );
}
