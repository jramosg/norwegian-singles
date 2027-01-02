import React, { useId, useState } from 'react';
import './MarathonBuildTab.css';
import {
  formatMarathonPaceNote,
  getMarathonBuildCopy,
  localizeMarathonBuildText,
  timedMarathonCopy,
} from '../../../i18n/marathon-build';
import { formatWeeklyPlanLabel, useTranslations } from '../../../i18n/ui';
import {
  BOOK_PEAK_LONG_RUN_MIN,
  buildMarathonPlan,
  findAdjacentMarathonQualityDays,
  formatBuildDistance,
  getBuildStartDate,
  getCurrentBuildWeek,
  getTargetPeakLongRunMin,
  getTimedMarathonWorkOptions,
  getWeekDurationMin,
  getWeekStartDate,
  getWeeksToMarathon,
  parseIsoDate,
  type MarathonBuildDay,
} from '../../../lib/marathon-build';
import {
  formatPaceRange,
  formatSpeedRange,
  getTrainingPaceRanges,
} from '../../../lib/paces';
import { getPlanByHours } from '../../../lib/training-plans';
import {
  estimateMarathonSessionDistanceKm,
  formatEstimatedDistance,
} from '../../../lib/weekly-volume';
import {
  formatMarathonRepTime,
  getSessionStepBreakdown,
} from '../../../lib/workout-export';
import SessionDistance from './SessionDistance';
import type {
  DisplayMode,
  Locale,
  LongRunDay,
  PaceRange,
  RunDays,
  TrainingPaces,
  WeekStart,
  WorkoutSettings,
} from '../../../types';

function mbSessionColor(day: MarathonBuildDay): string {
  if (day.kind === 'rest') return 'var(--color-text-muted)';
  if (day.kind === 'easy') return 'var(--color-easy)';
  if (day.kind === 'race') return 'var(--color-accent-primary)';
  return 'var(--color-threshold)';
}

function mbSessionLabel(
  day: MarathonBuildDay,
  unit: 'km' | 'mile',
  locale: Locale,
): string {
  if (day.kind === 'rest') return useTranslations(locale)('session.rest');
  if (day.kind === 'easy') return `${day.durationMin}E`;
  if (day.kind === 'race')
    return localizeMarathonBuildText(day.raceName, locale);
  if (day.timed?.repSeconds !== undefined) {
    const time = formatMarathonRepTime(day.timed.repSeconds, true);
    const reps = day.reps > 1 ? `${day.reps}×${time}` : time;
    return day.kind === 'marathon_specific' ? `${reps}*` : reps;
  }
  if (day.kind === 'subT') {
    const dist = formatBuildDistance(day.distanceM, unit, true);
    if (day.reps === 1) return `${dist} S`;
    return `${day.reps}×${dist}`;
  }
  if (day.kind === 'marathon_specific') {
    const dist = formatBuildDistance(day.distanceM, unit, true);
    if (day.reps === 1) return `${dist}*`;
    return `${day.reps}×${dist}*`;
  }
  return '-';
}

function mbSessionDetail(
  day: MarathonBuildDay,
  paces: TrainingPaces,
  unit: 'km' | 'mile',
  unitLabel: string,
  displayMode: DisplayMode,
  locale: Locale,
  settings?: WorkoutSettings,
): React.ReactNode {
  const t = useTranslations(locale);
  const ranges = getTrainingPaceRanges(paces);
  const fmtTarget = (range: PaceRange) =>
    displayMode === 'treadmill'
      ? formatSpeedRange(range, unit)
      : formatPaceRange(range, unit);
  if (day.kind === 'rest')
    return <div className="mb-day-meta">{t('session.rest')}</div>;

  if (day.kind === 'easy') {
    return (
      <>
        <div className="mb-day-main" style={{ color: 'var(--color-easy)' }}>
          {day.durationMin} min · {t('session.easy')}
        </div>
        <div className="mb-day-pace">
          {fmtTarget(ranges.easy)}{' '}
          <span className="mb-day-unit">{unitLabel}</span>
        </div>
      </>
    );
  }

  if (day.kind === 'race') {
    return (
      <div className="mb-day-main mb-day-race">
        {localizeMarathonBuildText(day.raceName, locale)}
      </div>
    );
  }

  if (day.timed || (day.kind === 'marathon_specific' && day.sourceSteps)) {
    const breakdown = getSessionStepBreakdown(
      day.kind === 'subT'
        ? { kind: 'marathon_subT', day }
        : { kind: 'marathon_specific', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
    return (
      <>
        <div className="mb-day-main mb-day-mp">{breakdown.mainSetSummary}</div>
        {breakdown.progression ? (
          <ol className="mb-progression mb-day-pace">
            {breakdown.progression.map((target, index) => (
              <li key={index}>{target}</li>
            ))}
          </ol>
        ) : breakdown.repPace ? (
          <div className="mb-day-pace">{breakdown.repPace}</div>
        ) : null}
        <div className="mb-day-meta">
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(Math.round(breakdown.totalDurationMin)),
          )}
        </div>
        {breakdown.recoveryInterval && (
          <div className="mb-day-meta">
            {breakdown.recoveryInterval} {t('plan.stepRecoveryShort')}
          </div>
        )}
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  if (day.kind === 'subT') {
    const pace = fmtTarget(ranges[day.paceColumn]);
    const dist = formatBuildDistance(day.distanceM, unit, false);
    const repLabel = day.reps === 1 ? dist : `${day.reps} × ${dist}`;
    const breakdown = getSessionStepBreakdown(
      { kind: 'marathon_subT', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
    return (
      <>
        <div
          className="mb-day-main"
          style={{ color: 'var(--color-threshold)' }}
        >
          {repLabel}
        </div>
        <div className="mb-day-pace">
          {pace} <span className="mb-day-unit">{unitLabel}</span>
        </div>
        <div className="mb-day-meta">
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(breakdown.totalDurationMin),
          )}
        </div>
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  if (day.kind === 'marathon_specific') {
    const pace = fmtTarget(ranges.marathonPace);

    const dist = formatBuildDistance(day.distanceM, unit, false);
    const repLabel =
      day.reps === 1 ? `${dist} @ MP` : `${day.reps} × ${dist} @ MP`;
    const paceNote = formatMarathonPaceNote(day, unit, locale, !!settings);
    const breakdown = getSessionStepBreakdown(
      { kind: 'marathon_specific', day },
      paces,
      unit,
      locale,
      displayMode,
      settings,
    );
    return (
      <>
        <div className="mb-day-main mb-day-mp">{repLabel}</div>
        <div className="mb-day-pace">
          {pace} <span className="mb-day-unit">{unitLabel}</span>
        </div>
        {paceNote && <div className="mb-day-meta">{paceNote}</div>}
        <div className="mb-day-meta">
          {day.warmupCooldownMin !== undefined ? '~' : ''}
          {t('plan.totalMinutes').replace(
            '{minutes}',
            String(breakdown.totalDurationMin),
          )}
        </div>
        <div className="mb-day-steps">
          {t('plan.stepWarmupShort')} {breakdown.warmupLabel} ·{' '}
          {t('plan.stepCooldownShort')} {breakdown.cooldownLabel} ·{' '}
          {breakdown.easyPace}
        </div>
      </>
    );
  }

  return null;
}

export interface MarathonBuildTabProps {
  settings?: WorkoutSettings;
  marathonDate: string;
  availableWeeks?: number;
  weeklyHours: number;
  timedWork: ReturnType<typeof getTimedMarathonWorkOptions>;
  onWorkoutModeChange: (timed: boolean) => void;
  runDays?: RunDays;
  longRunDay: LongRunDay;
  dayOrder: readonly number[];
  weekStart: WeekStart;
  paces: TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  displayMode: DisplayMode;
  locale: Locale;
}

export default function MarathonBuildTab({
  settings,
  marathonDate,
  availableWeeks,
  weeklyHours,
  timedWork,
  onWorkoutModeChange,
  runDays,
  longRunDay,
  dayOrder,
  weekStart,
  paces,
  unit,
  unitLabel,
  displayMode,
  locale,
}: MarathonBuildTabProps) {
  const t = useTranslations(locale);
  const copy = getMarathonBuildCopy(locale);
  const timedCopy = timedMarathonCopy[locale];
  const formatHintId = useId();
  const matchedPlan = getPlanByHours(weeklyHours);
  const tierLabel = formatWeeklyPlanLabel(matchedPlan.label, locale);
  const originalTierLabel = formatWeeklyPlanLabel(
    getPlanByHours(8).label,
    locale,
  );
  const isLowerVolume = matchedPlan.hours < 8;
  const targetPeakLongRunMin = getTargetPeakLongRunMin(paces.marathonPace);
  const weeks = buildMarathonPlan(availableWeeks, {
    marathonPaceSecondsPerKm: paces.marathonPace,
    runDays,
    longRunDay,
    dayOrder,
    timedWork,
    settings,
  });
  const totalWeeks = weeks.length;
  const isShortened = totalWeeks < 15;
  const hasScaledLongRun =
    targetPeakLongRunMin > BOOK_PEAK_LONG_RUN_MIN &&
    weeks.some((w) =>
      w.days.some((d) => d.kind === 'easy' && d.durationMin > 110),
    );
  const currentWeek = getCurrentBuildWeek(marathonDate, totalWeeks);
  const weeksLeft = getWeeksToMarathon(marathonDate);
  const startDate = getBuildStartDate(marathonDate, totalWeeks);
  const marathonDateObj = parseIsoDate(marathonDate);

  const todayLocal = new Date();
  todayLocal.setHours(0, 0, 0, 0);
  const notStarted =
    startDate !== null && currentWeek === null && todayLocal < startDate;
  const isFinished =
    startDate !== null && currentWeek === null && todayLocal >= startDate;

  const [expandedWeek, setExpandedWeek] = useState<number | null>(
    currentWeek ?? (notStarted ? 1 : null),
  );
  if (!marathonDateObj || !startDate) return null;

  const localeCode = locale === 'en' ? 'en-GB' : locale;
  // Weeks end on race day, which need not be a Sunday.
  const dayDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    return date;
  });
  const dayNames = dayDates.map((date) =>
    date.toLocaleDateString(localeCode, { weekday: 'long' }),
  );
  const shortDayNames = dayDates.map((date) =>
    date.toLocaleDateString(localeCode, { weekday: 'short' }),
  );
  const targetStartDow = weekStart === 'sunday' ? 0 : 1;
  const startOffset = Math.max(
    0,
    dayDates.findIndex((d) => d.getDay() === targetStartDow),
  );
  const displayIndices = Array.from(
    { length: 7 },
    (_, idx) => (startOffset + idx) % 7,
  );

  // Collect unique adjacent quality-day pairs across the build when custom schedule is active
  const adjacentPairKeys = new Set<string>();
  const adjacentQualityPairs: Array<[number, number]> = [];
  for (const w of weeks) {
    for (const pair of findAdjacentMarathonQualityDays(w.days)) {
      const key = `${pair[0]}-${pair[1]}`;
      if (!adjacentPairKeys.has(key)) {
        adjacentPairKeys.add(key);
        adjacentQualityPairs.push(pair);
      }
    }
  }

  const fmt = (d: Date) =>
    d.toLocaleDateString(localeCode, {
      day: 'numeric',
      month: 'short',
    });

  const noticeLines: string[] = [];
  if (isShortened) {
    noticeLines.push(
      copy.shortenedBanner(
        totalWeeks,
        timedWork ? '' : originalTierLabel,
        notStarted ? fmt(startDate) : undefined,
      ),
    );
  } else if (notStarted) {
    noticeLines.push(copy.startsOn(fmt(startDate)));
  }
  if (isLowerVolume && !timedWork) {
    noticeLines.push(copy.lowVolumeNote(originalTierLabel, tierLabel));
  }
  if (hasScaledLongRun) {
    noticeLines.push(copy.longRunScalingNote(targetPeakLongRunMin));
  }

  return (
    <div className="mb-root">
      {/* Header */}
      <div className="mb-header">
        <div className="mb-header-top">
          <div>
            <div className="mb-header-title">{copy.title}</div>
            <div className="mb-header-date">
              {marathonDateObj.toLocaleDateString(localeCode, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
            <div className="mb-header-subtitle">
              {timedWork
                ? new Intl.NumberFormat(locale, {
                    style: 'unit',
                    unit: 'week',
                    unitDisplay: 'long',
                  }).format(totalWeeks)
                : copy.subtitle(originalTierLabel, totalWeeks)}
            </div>
          </div>
          <div className="mb-header-badge">
            {notStarted ? (
              <>
                <span className="mb-badge-num">{weeksLeft}</span>
                <span className="mb-badge-label">{copy.weeks}</span>
              </>
            ) : isFinished ? (
              <span className="mb-badge-done">✓</span>
            ) : (
              <>
                <span className="mb-badge-num">{currentWeek}</span>
                <span className="mb-badge-label">/ {totalWeeks}</span>
              </>
            )}
          </div>
        </div>
        <div className="mb-format">
          <fieldset aria-describedby={timedWork ? formatHintId : undefined}>
            <legend>{timedCopy.format}</legend>
            <div className="mb-format-options">
              <label>
                <input
                  type="radio"
                  name={formatHintId}
                  checked={!timedWork}
                  onChange={() => onWorkoutModeChange(false)}
                />
                {timedCopy.original}
              </label>
              <label>
                <input
                  type="radio"
                  name={formatHintId}
                  checked={Boolean(timedWork)}
                  onChange={() => onWorkoutModeChange(true)}
                />
                {timedCopy.timed}
              </label>
            </div>
          </fieldset>
          {timedWork && (
            <p id={formatHintId}>
              {timedCopy.description.replace(
                '{budget}',
                new Intl.NumberFormat(locale, {
                  style: 'unit',
                  unit: 'hour',
                }).format(timedWork.budgetHours),
              )}
            </p>
          )}
        </div>
      </div>

      {noticeLines.length > 0 && (
        <div className="mb-notice" role="note">
          <div className="mb-notice-body">
            <span>{noticeLines[0]}</span>
            {noticeLines.slice(1).map((line, idx) => (
              <span key={idx} className="mb-notice-note">
                {line}
              </span>
            ))}
          </div>
        </div>
      )}

      {adjacentQualityPairs.length > 0 && (
        <div className="pv-recovery-warning mb-warning" role="status">
          <svg
            className="pv-warning-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div className="pv-warning-text">
            <strong className="pv-warning-title">
              {t('schedule.adjacentWarningTitle')}
            </strong>
            <span className="pv-warning-body">
              {t('schedule.adjacentWarningBody').replace(
                '{days}',
                adjacentQualityPairs
                  .map(([a, b]) => `${dayNames[a]} & ${dayNames[b]}`)
                  .join(', '),
              )}
            </span>
          </div>
        </div>
      )}

      {/* Week list */}
      <div className="mb-weeks">
        {weeks.map((week) => {
          const weekStartDate = getWeekStartDate(
            marathonDate,
            week.weekNumber,
            totalWeeks,
          );
          if (!weekStartDate) return null;
          const weekEnd = new Date(weekStartDate);
          weekEnd.setDate(weekEnd.getDate() + 6);
          const weekMinutes = getWeekDurationMin(
            week,
            paces.marathonPace,
            paces,
            settings,
          );
          const overBudget = timedWork
            ? Math.ceil(
                Math.round((weekMinutes - timedWork.budgetHours * 60) * 60) /
                  60,
              )
            : 0;
          const weekDistance = timedWork
            ? week.days.reduce(
                (km, day) =>
                  km + estimateMarathonSessionDistanceKm(day, paces, settings),
                0,
              )
            : 0;
          const isCurrent = week.weekNumber === currentWeek;
          const isPast =
            currentWeek !== null ? week.weekNumber < currentWeek : isFinished;
          const isOpen = expandedWeek === week.weekNumber;

          return (
            <div
              key={week.weekNumber}
              className={`mb-week ${isCurrent ? 'mb-week--current' : ''} ${isPast ? 'mb-week--past' : ''} ${isOpen ? 'is-open' : ''}`}
            >
              {/* Week header (always visible, clickable) */}
              <button
                className="mb-week-header"
                onClick={() => setExpandedWeek(isOpen ? null : week.weekNumber)}
                aria-expanded={isOpen}
              >
                <div className="mb-week-meta">
                  <span className="mb-week-num">
                    {t('plan.week')} {week.weekNumber}
                  </span>
                  <span className="mb-week-label">
                    {localizeMarathonBuildText(week.label, locale)}
                  </span>
                  {overBudget > 0 && (
                    <span className="mb-week-budget">
                      {timedCopy.overBudget.replace(
                        '{time}',
                        new Intl.NumberFormat(locale, {
                          style: 'unit',
                          unit: 'minute',
                        }).format(overBudget),
                      )}
                    </span>
                  )}
                </div>
                <div className="mb-week-right">
                  <span className="mb-week-volume">
                    <span className="mb-week-hours">
                      {copy.weekHoursPill(weekMinutes / 60)}
                    </span>
                    {timedWork && (
                      <span className="mb-week-distance">
                        {formatEstimatedDistance(weekDistance, unit, locale)}
                      </span>
                    )}
                  </span>
                  <span className="mb-week-dates">
                    {fmt(weekStartDate)} - {fmt(weekEnd)}
                  </span>
                  <span className="mb-week-chevron">{isOpen ? '▲' : '▼'}</span>
                </div>
              </button>

              {/* Compact day strip (always visible) */}
              <div className="mb-day-strip">
                {displayIndices.map((i) => {
                  const day = week.days[i];
                  const cellDate = new Date(weekStartDate);
                  cellDate.setDate(weekStartDate.getDate() + i);
                  return (
                    <div
                      key={i}
                      className="mb-strip-cell"
                      title={`${dayNames[i]}, ${fmt(cellDate)}`}
                    >
                      <span className="mb-strip-abbr">{shortDayNames[i]}</span>
                      <span
                        className="mb-strip-dot"
                        style={{ background: mbSessionColor(day) }}
                      />
                      <span className="mb-strip-label">
                        {mbSessionLabel(day, unit, locale)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Expanded day details (always mounted; screen accordion controlled by CSS so @media print shows all weeks) */}
              <div className="mb-day-grid">
                {displayIndices.map((i) => {
                  const day = week.days[i];
                  const cellDate = new Date(weekStartDate);
                  cellDate.setDate(weekStartDate.getDate() + i);
                  return (
                    <div
                      key={i}
                      className={`mb-day-card mb-day-card--${day.kind}`}
                    >
                      <div className="mb-day-card-header">
                        <span className="mb-day-card-name">
                          {shortDayNames[i]}
                        </span>
                        <span className="mb-day-card-date">
                          {fmt(cellDate)}
                        </span>
                        <span
                          className="mb-day-card-dot"
                          style={{ background: mbSessionColor(day) }}
                        />
                      </div>
                      <div className="mb-day-card-body">
                        {mbSessionDetail(
                          day,
                          paces,
                          unit,
                          unitLabel,
                          displayMode,
                          locale,
                          settings,
                        )}
                        {day.kind !== 'rest' && (
                          <SessionDistance
                            distanceKm={estimateMarathonSessionDistanceKm(
                              day,
                              paces,
                              settings,
                            )}
                            unit={unit}
                            locale={locale}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
