import { references, type PaceTarget } from './pace-percent';
import type { TrainingPaces, UserInput } from '../types';
import { parseIsoDate } from './marathon-build';
import { calculateVDOT, estimateRaceTime } from './vdot';

export interface Segment {
  amount: number;
  measure: 's' | 'min' | 'm' | 'mi';
  pace: number;
  relative?: PaceTarget;
  endPace?: number;
  hrZone?: number;
  kind: 'work' | 'recovery';
}
export interface Block {
  sets: number;
  reps: number;
  steps: Segment[];
  gap: Segment;
}
export interface Workout {
  name: string;
  warmup: number;
  cooldown: number;
  blocks: Block[];
}
export type Replacements = Record<string, Workout>;

export function segmentVolume(step: Segment) {
  const { amount, measure, pace } = step;
  const meters =
    measure === 'mi' ? amount * 1609.344 : measure === 'm' ? amount : undefined;
  const seconds =
    meters === undefined
      ? amount * (measure === 'min' ? 60 : 1)
      : (meters * pace) / 1000;
  return { ...step, meters, seconds };
}

export function workoutVolume(w: Workout, paces: TrainingPaces) {
  const groups = w.blocks.flatMap((b, blockIndex) => {
    const progressive =
      b.reps > 1 && b.steps.some((s) => s.endPace !== undefined);
    return Array.from({ length: b.sets }, (_, set) => {
      const groups = Array.from(
        { length: progressive ? b.reps : 1 },
        (_, rep) => ({
          blockIndex,
          reps: progressive ? 1 : b.reps,
          steps: b.steps.map((s) =>
            segmentVolume({
              ...s,
              pace:
                progressive && s.endPace !== undefined
                  ? s.pace + ((s.endPace - s.pace) * rep) / (b.reps - 1)
                  : s.pace,
            }),
          ),
        }),
      );
      if (set < b.sets - 1 && b.gap.amount)
        groups.push({ blockIndex, reps: 1, steps: [segmentVolume(b.gap)] });
      return groups;
    }).flat();
  });
  let seconds = (w.warmup + w.cooldown) * 60;
  let distanceKm = seconds / paces.easy;
  let work = 0;
  for (const group of groups)
    for (const step of group.steps) {
      const time = step.seconds * group.reps;
      seconds += time;
      distanceKm += time / step.pace;
      if (step.kind === 'work') work += time;
    }
  return {
    groups,
    totalMinutes: seconds / 60,
    distanceKm,
    subTMinutes: 0,
    workMinutes: work / 60,
  };
}

function validSegment(s: Segment, optional = false) {
  if (
    !s ||
    !['work', 'recovery'].includes(s.kind) ||
    !Number.isFinite(s.pace) ||
    (s.relative
      ? s.pace < 45 || s.pace > 2400
      : s.pace < 90 || s.pace > 1200) ||
    (s.relative !== undefined &&
      (!s.relative ||
        s.hrZone !== undefined ||
        s.endPace !== undefined ||
        !references.includes(s.relative.reference) ||
        !Number.isFinite(s.relative.percent) ||
        s.relative.percent <= 0 ||
        s.relative.percent >= 200 ||
        (s.relative.manual !== undefined &&
          (!Number.isFinite(s.relative.manual) ||
            s.relative.manual < 45 ||
            s.relative.manual > 2400)))) ||
    (s.endPace !== undefined &&
      (optional ||
        !Number.isFinite(s.endPace) ||
        s.endPace < 90 ||
        s.endPace > 1200)) ||
    (s.hrZone !== undefined &&
      (s.endPace !== undefined ||
        !Number.isInteger(s.hrZone) ||
        s.hrZone < 1 ||
        s.hrZone > 5))
  )
    return false;
  const max = { s: 7200, min: 120, m: 42000, mi: 26 }[s.measure];
  return (
    Number.isFinite(s.amount) &&
    s.amount >= 0 &&
    s.amount <= max &&
    (optional || s.amount > 0) &&
    (s.measure === 'mi'
      ? s.amount === 0 || s.amount >= 0.01
      : Number.isInteger(s.amount))
  );
}

export function validWorkout(value: unknown): value is Workout {
  const w = value as Workout;
  const count = (n: number, min: number, max: number) =>
    Number.isInteger(n) && n >= min && n <= max;
  return (
    !!w &&
    typeof w.name === 'string' &&
    !!w.name.trim() &&
    w.name.length <= 60 &&
    !/^[=+@-]|[\r\n]/.test(w.name.trim()) &&
    count(w.warmup, 0, 90) &&
    count(w.cooldown, 0, 90) &&
    Array.isArray(w.blocks) &&
    count(w.blocks.length, 1, 20) &&
    w.blocks.every(
      (b) =>
        b &&
        count(b.sets, 1, 20) &&
        count(b.reps, 1, 100) &&
        validSegment(b.gap, true) &&
        b.gap.kind === 'recovery' &&
        Array.isArray(b.steps) &&
        count(b.steps.length, 1, 20) &&
        b.steps.every((s) => validSegment(s)),
    ) &&
    w.blocks.reduce((n, b) => n + b.sets * b.reps * b.steps.length, 0) <= 2000
  );
}

export function planKey(input: UserInput) {
  const {
    weeklyHours,
    raceDistance,
    raceTime,
    customDistanceKm,
    thresholdPace,
    thresholdPaceUnit,
    time5K,
    time10K,
  } = input;
  // A larger easy budget keeps the same dated singles replacements.
  return JSON.stringify([
    weeklyHours > 9 && weeklyHours <= 10 ? 9 : weeklyHours,
    ...(input.doubleThreshold ? ['doubleThreshold'] : []),
    raceDistance,
    raceTime,
    customDistanceKm,
    thresholdPace,
    thresholdPaceUnit,
    time5K,
    time10K,
  ]);
}

export interface Library {
  workouts: Workout[];
  plans: Record<string, Replacements>;
}
const key = 'nsm-workouts-v1';
// The first editor saved one work/recovery pair without a block wrapper.
export function readWorkout(
  value: unknown,
  easyPace: number,
): Workout | undefined {
  if (validWorkout(value)) return value;
  if (!value || typeof value !== 'object' || 'blocks' in value) return;
  const old = value as Omit<Workout, 'blocks'> & {
    work: number;
    measure: Segment['measure'];
    pace: number;
    reps: number;
    recovery: number;
  };
  const gap: Segment = {
    kind: 'recovery',
    pace: easyPace,
    amount: 120,
    measure: 's',
  };
  const steps: Segment[] = [
    { kind: 'work', pace: old.pace, amount: old.work, measure: old.measure },
  ];
  if (old.recovery !== 0) steps.push({ ...gap, amount: old.recovery });
  const w = {
    name: old.name,
    warmup: old.warmup,
    cooldown: old.cooldown,
    blocks: [{ sets: 1, reps: old.reps, steps, gap }],
  };
  return validWorkout(w) ? w : undefined;
}

export function loadLibrary(easyPace: number): Library {
  try {
    const data: Library = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data?.workouts) && data.plans) {
      const plans: Library['plans'] = {};
      for (const [id, dates] of Object.entries(data.plans)) {
        if (!id.startsWith('[') || !dates) continue;
        plans[id] = Object.fromEntries(
          Object.entries(dates).flatMap(([date, value]) => {
            const w = readWorkout(value, easyPace);
            return w && parseIsoDate(date) ? [[date, w]] : [];
          }),
        );
      }
      return {
        workouts: data.workouts
          .map((w) => readWorkout(w, easyPace))
          .filter(validWorkout),
        plans,
      };
    }
  } catch {
    /* Storage may be disabled. */
  }
  return { workouts: [], plans: {} };
}

export function saveLibrary(library: Library) {
  try {
    localStorage.setItem(key, JSON.stringify(library));
    return true;
  } catch {
    return false;
  }
}

/**
 * Progressive 45/15 X-session adapted from Marius Bakken's book (pp. 112-113):
 * 15-18 reps in the middle model up to 25-30 reps in full double threshold,
 * progressing from 10K to 5K race pace with 15 s easy float recovery.
 * Fits inside Saturday's 55-minute slot and stays under 30 min of fast work.
 */
export function makeXSession(paces: TrainingPaces, reps = 18): Workout {
  const clampedReps = Math.min(30, Math.max(15, Math.round(reps)));
  const fiveKPace = Math.round(paces.fiveKSeconds / 5);
  const vdot = calculateVDOT(5000, paces.fiveKSeconds);
  const estimatedTenKPace =
    Number.isFinite(vdot) && vdot > 0
      ? Math.round(estimateRaceTime(vdot, '10K') / 10)
      : Math.round(fiveKPace * 1.045);
  const tenKPace = Math.max(fiveKPace + 1, estimatedTenKPace);
  const remaining = Math.max(10, 55 - clampedReps);
  const warmup = Math.ceil(remaining / 2);
  const cooldown = remaining - warmup;
  const recovery: Segment = {
    kind: 'recovery',
    amount: 15,
    measure: 's',
    pace: paces.easy,
  };
  return {
    name: `X · ${clampedReps} × 45/15`,
    warmup,
    cooldown,
    blocks: [
      {
        sets: 1,
        reps: clampedReps,
        gap: { ...recovery, amount: 120 },
        steps: [
          {
            kind: 'work',
            amount: 45,
            measure: 's',
            pace: tenKPace,
            endPace: fiveKPace,
          },
          recovery,
        ],
      },
    ],
  };
}
