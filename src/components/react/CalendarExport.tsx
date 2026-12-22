import { useState } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import { gear } from '../../lib/affiliate';
import { buildPlanUrl } from '../../lib/plan-url';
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
  weekly: WeeklyPlan;
  paces: TrainingPaces;
  unit: Unit;
  input: UserInput;
  tab: string;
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
  const options = { locale, unit, startDate };
  const valid =
    marathon ||
    (startDate &&
      new Date(startDate + 'T12:00:00').getDay() === (sundayFirst ? 0 : 1));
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
    const planUrl = buildPlanUrl(locale, { ...input, unit });
    setStatus('');
    if (format === 'ics') {
      downloadTextFile(
        file + '.ics',
        generateIcs(sessions, { scope, unit, locale, planUrl }),
        'text/calendar;charset=utf-8',
      );
      setStatus(t('export.downloaded'));
    } else if (format === 'csv') {
      downloadTextFile(
        file + '.csv',
        generateCsv(sessions, locale, { planUrl }),
        'text/csv;charset=utf-8',
      );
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
          generateZwo(chosen.workout, unit, { locale, planUrl }),
          'application/xml;charset=utf-8',
        );
        setStatus(t('export.downloadedZwo'));
      } else if (format === 'intervals_icu') {
        const text = generateIntervalsIcuWorkout(chosen.workout, unit, {
          locale,
          planUrl,
        });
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
          <WatchSyncGearShelf locale={locale} />
        </details>
      )}
      <div role="status">{status}</div>
    </div>
  );
}

const WATCH_SHELF_KEYS = ['coros-pace4', 'polar-h10'] as const;

export function WatchSyncGearShelf({ locale }: { locale: Locale }) {
  const t = useTranslations(locale);
  const picks = WATCH_SHELF_KEYS.map((key) => {
    const item = gear.find((g) => g.key === key);
    if (!item) return null;
    return {
      item,
      role:
        key === 'coros-pace4'
          ? t('export.gearWatchNote')
          : t('export.gearStrapNote'),
      variant: key === 'coros-pace4' ? 'watch' : 'strap',
    };
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (picks.length === 0) return null;

  return (
    <div className="calendar-gear-divider">
      <div className="calendar-gear-shelf" aria-label={t('export.gearTitle')}>
        <div className="calendar-gear-head">
          <span className="calendar-gear-title">{t('export.gearTitle')}</span>
          <span className="calendar-gear-paid">{t('export.paidLinks')}</span>
        </div>
        <div className="calendar-gear-grid">
          {picks.map(({ item, role, variant }) => (
            <a
              key={item.key}
              className="calendar-gear-card"
              href={item.link}
              target="_blank"
              rel="sponsored nofollow noopener noreferrer"
              data-monetization="affiliate"
              data-placement="export-watch-drawer"
              data-item={item.key}
            >
              <span
                className={`calendar-gear-icon calendar-gear-icon--${variant}`}
                aria-hidden="true"
              >
                {variant === 'watch' ? (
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
                    <path d="M12 10v2.2l1.6 1" />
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
                    <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
                    <path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
                  </svg>
                )}
              </span>
              <span className="calendar-gear-meta">
                <strong>{item.title}</strong>
                <span>{role}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
