import { useState } from 'react';
import type {
  CalendarExportCopy,
  CalendarExportUiKey,
} from '../../i18n/island-copy-client';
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
  getUpcomingMonday,
  type ExportScope,
  type ExportFormat,
} from '../../lib/workout-export';
import './CalendarExport.css';

interface Props {
  locale: Locale;
  copy: CalendarExportCopy;
  weekly: WeeklyPlan;
  paces: TrainingPaces;
  unit: Unit;
  input: UserInput;
  tab: string;
}

export default function CalendarExport(props: Props) {
  const [open, setOpen] = useState(false);
  const t = (key: CalendarExportUiKey) => props.copy.ui[key];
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

function Options({ locale, copy, weekly, paces, unit, input, tab }: Props) {
  const t = (key: CalendarExportUiKey) => copy.ui[key];
  const [scope, setScope] = useState<ExportScope>(
    tab === 'marathon' ? 'marathon_15w' : tab === 'taper' ? 'taper_10k' : '1w',
  );
  const [monday, setMonday] = useState(getUpcomingMonday);
  const [sunday, setSunday] = useState(() =>
    addDays(monday, new Date().getDay() === 1 ? 6 : -1),
  );
  const sundayFirst = input.weekStart === 'sunday' && scope !== 'marathon_15w';
  const [startDate, setStart] = sundayFirst
    ? [sunday, setSunday]
    : [monday, setMonday];
  const startLabel = t(
    sundayFirst ? 'export.startSunday' : 'export.startMonday',
  );
  const [mode, setMode] = useState<'all' | 'single'>('all');
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('');
  const marathon = scope === 'marathon_15w' && input.marathonDate;
  const scheduleOptions = {
    runDays: input.runDays,
    longRunDay: input.longRunDay,
    dayOrder: input.dayOrder,
  };
  const options = { locale, unit, startDate, copy };
  const valid =
    marathon ||
    (startDate &&
      new Date(startDate + 'T12:00:00').getDay() === (sundayFirst ? 0 : 1));
  const sessions = !valid
    ? []
    : marathon
      ? buildMarathonSchedule(paces, {
          unit,
          copy,
          weeklyHours: input.weeklyHours,
          marathonWeeks: input.marathonWeeks,
          marathonDate: marathon,
          scheduleOptions,
        })
      : scope === 'taper_10k' || scope === 'taper_half'
        ? buildTaperSchedule(
            scope === 'taper_10k' ? TAPER_10K : TAPER_HALF,
            weekly,
            paces,
            {
              startDate,
              unit,
              copy,
              scheduleOptions,
            },
          )
        : buildWeeklySchedule(weekly, paces, {
            ...options,
            weeks: scope === '1w' ? 1 : 6,
          });
  const workouts = sessions.filter((s) => s.workout);
  const chosen = workouts[index] ?? workouts[0];
  const date = (iso: string) =>
    new Date(iso + 'T12:00:00').toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  async function save(format: ExportFormat) {
    const file = 'norwegian-singles-' + scope;
    setStatus('');
    if (format === 'ics') {
      downloadTextFile(
        file + '.ics',
        generateIcs(sessions, { scope, unit, copy }),
        'text/calendar;charset=utf-8',
      );
      setStatus(t('export.downloaded'));
    } else if (format === 'csv') {
      downloadTextFile(
        file + '.csv',
        generateCsv(sessions, copy),
        'text/csv;charset=utf-8',
      );
    } else if (format === 'intervals_icu_all') {
      const text = generateIntervalsIcuSchedule(sessions, unit, copy);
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
    trackEvent('plan_export', { format, scope, unit, locale });
  }
  return (
    <div className="calendar-body" onChange={() => setStatus('')}>
      <div className="calendar-fields">
        <label>
          {t('export.horizon')}
          <select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as ExportScope);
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
            {startLabel}
            <input
              type="date"
              required
              min={sundayFirst ? '1900-01-07' : '1900-01-01'}
              step="7"
              value={startDate}
              aria-invalid={!valid}
              onChange={(e) => setStart(e.target.value)}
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
      {valid ? (
        <p>
          <strong>
            {date(sessions[0].date)} –{' '}
            {date(sessions[sessions.length - 1].date)}
          </strong>
        </p>
      ) : (
        <p role="alert">{startLabel}</p>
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
