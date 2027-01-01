import type { TranslationKey } from '../../../i18n/ui';
import {
  formatPaceRange,
  formatSpeedRange,
  getTrainingPaceRanges,
} from '../../../lib/paces';
import {
  adaptTaperPlan,
  type AdaptedTaperDay,
  type TaperPlan,
} from '../../../lib/tapering';
import {
  getDisplayDayIndices,
  type ScheduleOptions,
  type WeeklyPlan,
} from '../../../lib/training-plans';
import { formatEstimatedDistance } from '../../../lib/weekly-volume';
import {
  formatDistanceForUnit,
  getSessionStepBreakdown,
  type SessionStepBreakdown,
} from '../../../lib/workout-export';
import type {
  DisplayMode,
  Locale,
  PaceRange,
  TrainingPaces,
  WeekStart,
  WorkoutSettings,
} from '../../../types';

const FULL_DAY_KEYS: Record<string, TranslationKey> = {
  monday: 'day.monday',
  tuesday: 'day.tuesday',
  wednesday: 'day.wednesday',
  thursday: 'day.thursday',
  friday: 'day.friday',
  saturday: 'day.saturday',
  sunday: 'day.sunday',
};

export interface TaperTableProps {
  settings?: WorkoutSettings;
  plan: TaperPlan;
  weekly: WeeklyPlan;
  scheduleOptions: ScheduleOptions;
  weekStart: WeekStart;
  paces: TrainingPaces;
  unit: 'km' | 'mile';
  unitLabel: string;
  displayMode: DisplayMode;
  locale: Locale;
  title: string;
  t: (key: TranslationKey) => string;
}

export default function TaperTable({
  settings,
  plan,
  weekly,
  scheduleOptions,
  weekStart,
  paces,
  unit,
  unitLabel,
  displayMode,
  locale,
  title,
  t,
}: TaperTableProps) {
  const ranges = getTrainingPaceRanges(paces);
  const fmtTarget = (range: PaceRange) =>
    `${displayMode === 'treadmill' ? formatSpeedRange(range, unit) : formatPaceRange(range, unit)} ${unitLabel}`;
  const mpLabel = fmtTarget(ranges.marathonPace);
  const easyLabel = fmtTarget(ranges.easy);
  const adapted = adaptTaperPlan(plan, weekly, scheduleOptions);
  const displayIndices = getDisplayDayIndices(weekStart);
  const taperDayLabel = (day: string) => {
    const key = FULL_DAY_KEYS[day.toLowerCase()];
    return key ? t(key) : day;
  };

  const descFor = (d: AdaptedTaperDay): string => {
    switch (d.resolvedKind) {
      case 'rest':
        return t('session.rest');
      case 'easy_normal':
      case 'easy_shorter':
        return `${t('plan.easyRun')} ${d.durationMin ?? 0} min (${easyLabel})`;
      case 'subt_normal': {
        if (d.subTSession) {
          const s = d.subTSession;
          const label =
            s.repDistanceM !== undefined && s.repDistanceM > 0
              ? `${s.reps} × ${formatDistanceForUnit(s.repDistanceM, unit)}`
              : `${s.reps} × ${s.repDurationMin} min`;
          const subTLabel = fmtTarget(ranges[s.paceColumn]);
          return `${label} (${t('plan.normalWorkout')} · ${subTLabel})`;
        }
        return t(d.description as TranslationKey);
      }
      case 'subt_modified':
        // Inject the actual MP pace/speed range into the description where it says "@ MP"
        return t(d.description as TranslationKey).replace(
          /@ (?:MP|AM)/,
          `@ ${locale === 'fr' ? 'AM' : 'MP'} (${mpLabel})`,
        );
      case 'race':
        return t('session.race');
      default:
        return t(d.description as TranslationKey);
    }
  };

  const stepBreakdownFor = (
    d: AdaptedTaperDay,
  ): SessionStepBreakdown | null => {
    if (d.resolvedKind === 'subt_normal' && d.subTSession) {
      return getSessionStepBreakdown(
        { kind: 'weekly_subT', session: d.subTSession },
        paces,
        unit,
        locale,
        displayMode,
        settings,
      );
    }
    if (d.resolvedKind === 'subt_modified') {
      return getSessionStepBreakdown(
        { kind: 'taper_modified', day: d },
        paces,
        unit,
        locale,
        displayMode,
        settings,
      );
    }
    return null;
  };

  return (
    <div className="pv-taper-section">
      <h3 className="pv-taper-title">{title}</h3>
      <table className="pv-taper-table">
        <tbody>
          {displayIndices.map((idx) => {
            const d = adapted.days[idx];
            const breakdown = stepBreakdownFor(d);
            return (
              <tr key={d.day}>
                <td>{taperDayLabel(d.day)}</td>
                <td>
                  <div>{descFor(d)}</div>
                  {breakdown && (
                    <div className="pv-taper-steps">
                      {t('plan.stepWarmup')} {breakdown.warmupLabel} ·{' '}
                      {t('plan.stepCooldown')} {breakdown.cooldownLabel} ·{' '}
                      {breakdown.easyPace}
                      {settings && (
                        <>
                          {' '}
                          · {breakdown.totalDurationMin} min ·{' '}
                          {formatEstimatedDistance(
                            breakdown.distanceKm,
                            unit,
                            locale,
                          )}
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
