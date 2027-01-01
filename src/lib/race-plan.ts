import type { Locale, TrainingPaces, Unit, UserInput } from '../types';
import { t } from '../i18n/ui';
import { raceText } from '../i18n/race';
import { type Replacements } from './custom-workouts';
import { referencePaces } from './pace-percent';
import { DAYS_OF_WEEK, type WeeklyPlan } from './training-plans';
import { getReverseTaperPlan, getTaperPlan } from './tapering';
import {
  addDays,
  buildWeeklySchedule,
  buildCustomWorkout,
  buildEasyStructuredWorkout,
  buildSubTStructuredWorkout,
  type ScheduledSession,
  type StructuredWorkout,
} from './workout-export';

export type RaceSession = ScheduledSession & {
  originalMin?: number;
  x?: boolean;
  replaced?: boolean;
};
type SetSpec = [reps: number, length: number, recoverySec: number];
// Unofficial adaptations. Length is in metres for road reps and minutes for the half.
const stages: Record<'5K' | '10K' | '21K', SetSpec[]> = {
  '5K': [
    [8, 200, 60],
    [6, 400, 90],
    [4, 800, 150],
    [4, 1000, 180],
    [4, 1000, 180],
    [4, 1000, 180],
    [4, 200, 60],
  ],
  '10K': [
    [6, 400, 60],
    [5, 600, 90],
    [4, 1000, 120],
    [3, 1200, 120],
    [2, 2000, 180],
    [2, 2000, 180],
    [4, 400, 60],
  ],
  '21K': [
    [3, 6, 90],
    [3, 7, 90],
    [3, 8, 90],
    [2, 12, 120],
    [2, 12, 120],
    [2, 12, 120],
    [2, 6, 90],
  ],
};

export function buildRaceSchedule(
  weekly: WeeklyPlan,
  paces: TrainingPaces,
  input: UserInput,
  unit: Unit,
  locale: Locale,
  replacements?: Replacements,
): RaceSession[] {
  const { goal, workoutSettings: settings } = input;
  if (!goal) return [];
  const { distance, date, start } = goal;
  const copy = raceText[locale];
  const refs = referencePaces(paces, input);
  const pace =
    distance === '21K' ? Math.max(refs.HM, paces.rep6min) : refs[distance];
  const base = buildWeeklySchedule(weekly, paces, {
    startDate: addDays(date, -55),
    weeks: 9,
    locale,
    unit,
    settings,
  });
  const normal = (s: ScheduledSession) =>
    weekly.days[DAYS_OF_WEEK.indexOf(s.dayOfWeek)];
  const short = (s: ScheduledSession) => {
    const day = normal(s);
    return day.kind === 'subT' && day.paceColumn === 'rep3min';
  };
  const slots = base.filter((s) => s.date >= start && s.week < 8 && short(s));
  const raceWeek = base.filter((s) => s.week === 8);
  const quality = raceWeek.filter((s) => s.kind === 'subT');
  const drop =
    quality.find((s) => s.date === date) ??
    quality.find((s) => s.date === addDays(date, -1)) ??
    quality.find(short) ??
    quality.at(-1);
  const restRace = raceWeek.at(-1)?.kind === 'rest';
  const target = distance === '10K' ? '10k' : 'half';
  const taper = getTaperPlan(target).days;
  const recovery = getReverseTaperPlan(target).days;
  const firstRun = base.find((s) => s.week === 9 && s.kind !== 'rest')?.date;
  return base
    .filter(
      (s) =>
        s.date >= start &&
        (distance !== '5K' || s.week < 9 || s.date <= (firstRun ?? date)),
    )
    .flatMap((s): RaceSession[] => {
      const phase =
        s.week === 8 ? copy.race : s.week === 9 ? copy.after : copy.plan;
      const row = { ...s, phase };
      if (s.date === date)
        return s.slot === 'PM'
          ? []
          : [
              {
                ...row,
                slot: undefined,
                kind: 'race',
                title:
                  t(locale, 'session.race') +
                  ' · ' +
                  t(locale, `distance.${distance}`),
                notes: '',
                durationMin: 0,
                workout: undefined,
              },
            ];
      if (s.kind === 'rest' || (restRace && s === drop))
        return [
          {
            ...row,
            kind: 'rest',
            title: t(locale, 'session.rest'),
            notes: '',
            durationMin: 0,
            workout: undefined,
          },
        ];
      const offset = Math.round(
        (Date.parse(s.date) - Date.parse(date)) / 86400000,
      );
      const template =
        distance === '5K' || offset < -6
          ? undefined
          : offset < 0
            ? taper[offset + 6]
            : recovery[offset - 1];
      function easy(factor = 1): RaceSession {
        const durationMin = Math.round(s.durationMin * factor);
        const title = [s.slot, t(locale, 'plan.easyRun'), durationMin + ' min']
          .filter(Boolean)
          .join(' · ');
        const workout = buildEasyStructuredWorkout(
          title,
          durationMin,
          paces,
          unit,
        );
        return {
          ...row,
          kind: 'easy',
          durationMin,
          title,
          workout,
          notes: workout.notes,
        };
      }
      if (s.kind === 'easy')
        return [template?.factor ? easy(template.factor) : row];
      if (
        s === drop ||
        offset === -1 ||
        s.date === firstRun ||
        template?.kind.startsWith('easy')
      )
        return [easy(template?.factor)];
      const original = s.workout!;
      const budget =
        original.reps *
        (original.repDurationSec ??
          (original.repDistanceM! * original.repPaceSecPerKm) / 1000);
      function fit(
        [count, length, recoverySeconds]: SetSpec,
        targetPace: number,
        timed: boolean,
      ): StructuredWorkout | undefined {
        for (let reps = count; reps >= 2; reps--) {
          const work =
            reps * (timed ? length * 60 : (length * targetPace) / 1000);
          if (work > budget) continue;
          const totalDurationMin =
            20 + Math.ceil((work + (reps - 1) * recoverySeconds) / 60);
          const workout = buildSubTStructuredWorkout(
            {
              kind: 'subT',
              reps,
              recoverySeconds,
              totalDurationMin,
              paceColumn: 'rep3min',
              repDurationMin: timed ? length : 0,
              repDistanceM: timed ? undefined : length,
            },
            paces,
            unit,
            locale,
            settings,
            targetPace,
          );
          if (workout.totalDurationMin <= s.durationMin) return workout;
        }
      }
      let planned = original;
      let x = false;
      const index = slots.indexOf(s);
      if (index >= 0 && slots.length >= 2) {
        for (let i = s.week === 7 ? 6 : index; i >= 0; i--) {
          const workout = fit(stages[distance][i], pace, distance === '21K');
          if (workout) {
            planned = {
              ...workout,
              title:
                t(locale, `distance.${distance}`) + ' X · ' + workout.title,
            };
            x = true;
            break;
          }
          if (s.week === 7) break;
        }
      } else if (template?.kind === 'subt_modified') {
        const spec: SetSpec =
          template.description === 'taper.desc.3x10_mp_reduced'
            ? [3, 10, 120]
            : template.description === 'taper.desc.3x6_mp_reduced'
              ? [3, 6, 90]
              : [6, 3, 60];
        const modified = fit(
          spec,
          template.description === 'taper.desc.10k_taper_thursday'
            ? paces.rep6min
            : paces.marathonPace,
          true,
        );
        if (!modified) return [easy()];
        planned = modified;
      }
      const custom = replacements?.[s.date];
      const workout = custom
        ? buildCustomWorkout(custom, paces, unit, locale)
        : planned;
      return [
        {
          ...row,
          kind: custom || x ? 'custom' : 'subT',
          x,
          replaced: !!custom,
          originalMin: planned.totalDurationMin,
          workout,
          title: workout.title,
          notes: workout.notes,
          durationMin: workout.totalDurationMin,
        },
      ];
    });
}
