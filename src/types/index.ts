// Types for Norwegian Singles Training Application

export type Distance =
  | '42K'
  | '21K'
  | '15K'
  | '10K'
  | '5K'
  | '2MI'
  | '3200M'
  | '3K'
  | '1MI'
  | '1600M'
  | '1500M';
export type RaceDistance = Distance | 'custom';
export type FitnessInputMode = 'race' | 'threshold';
export type Locale = 'en' | 'es' | 'ko' | 'de' | 'fr' | 'it' | 'pt-BR';
export type Unit = 'km' | 'mile';
export type DisplayMode = 'road' | 'treadmill';
export type RunDays = 4 | 5 | 6 | 7;
export type LongRunDay = 'saturday' | 'sunday';
export type WeekStart = 'monday' | 'sunday';
export type SubTMode = 'time' | 'distance';
export type PaceModel = 'nsm' | 'bakken';

export const DISTANCE_METERS: Record<Distance, number> = {
  '42K': 42195,
  '21K': 21097.5,
  '15K': 15000,
  '10K': 10000,
  '5K': 5000,
  '2MI': 3218.688,
  '3200M': 3200,
  '3K': 3000,
  '1MI': 1609.344,
  '1600M': 1600,
  '1500M': 1500,
};

export const MIN_CUSTOM_DISTANCE_METERS = 800;

export type EasyStep = { minutes: number } | { meters: number };
export interface WorkoutSettings {
  warmup?: EasyStep;
  cooldown?: EasyStep;
}

export type SessionPart = 'morning' | 'afternoon';
export type SessionSlotKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '0a'
  | '0p'
  | '1a'
  | '1p'
  | '2a'
  | '2p'
  | '3a'
  | '3p'
  | '4a'
  | '4p'
  | '5a'
  | '5p'
  | '6a'
  | '6p';

export type SubTPaceColumn = 'rep3min' | 'rep6min' | 'rep10min';

export interface EasySessionOverride {
  kind: 'easy';
  durationMin: number;
}

export interface SubTSessionOverride {
  kind: 'subT';
  reps: number;
  repDurationMin?: number;
  repDistanceM?: number;
  paceColumn: SubTPaceColumn;
  recoverySeconds: number;
}

export type SessionOverride = EasySessionOverride | SubTSessionOverride;
export type SessionOverrides = Partial<Record<SessionSlotKey, SessionOverride>>;
/** Dated slot key: ISO date `YYYY-MM-DD`, or `YYYY-MM-DDa` / `YYYY-MM-DDp` for AM/PM double slots. */
export type DatedSlotKey = string;
export type DatedSessionOverrides = Partial<
  Record<DatedSlotKey, SessionOverride>
>;

/** User input from the form */
export interface UserInput {
  /** Fitness input mode ('race' by default when omitted). */
  inputMode?: FitnessInputMode;
  /** Primary race distance for the entered result. */
  raceDistance?: RaceDistance;
  /** Race time for raceDistance as "mm:ss" or "h:mm:ss". */
  raceTime?: string;
  /** Custom race distance value, used when raceDistance is custom. */
  customDistance?: number;
  /** Unit for customDistance, used when raceDistance is custom. */
  customDistanceUnit?: Unit;
  /** Legacy custom race distance in kilometers. */
  customDistanceKm?: number;
  /** Lactate threshold (LT2) pace as "mm:ss", used when inputMode is 'threshold'. */
  thresholdPace?: string;
  /** Unit for thresholdPace ('km' or 'mile'), defaults to unit when omitted. */
  thresholdPaceUnit?: Unit;
  /** 5K race time as "mm:ss" (preferred for pace lookup) */
  time5K?: string;
  /** 10K race time as "mm:ss" or "h:mm:ss" (will estimate 5K) */
  time10K?: string;
  /** Weekly training hours (4.5 to 8) */
  weeklyHours: number;
  doubleThreshold?: boolean;
  xSession?: boolean;
  unit: Unit;
  /** Target marathon date as ISO date string (YYYY-MM-DD), optional */
  marathonDate?: string;
  /** Fixed on creation so a shared build retains its history. Legacy plans have 15 weeks. */
  marathonWeeks?: number;
  /** Opt in to the unofficial time-based marathon workouts. */
  marathonWorkoutMode?: 'time';
  /** Weekly run frequency (4, 5, 6, or 7 days), optional */
  runDays?: RunDays;
  /** Preferred long-run day ('saturday' or 'sunday'), optional */
  longRunDay?: LongRunDay;
  /** First day of the week in calendar views ('monday' or 'sunday'), optional */
  weekStart?: WeekStart;
  /** Custom 7-day permutation (indices 0..6 for Mon..Sun), optional */
  dayOrder?: number[];
  /** Sub-T interval format ('time' or 'distance'), defaults to 'time' */
  subTMode?: SubTMode;
  paceModel?: PaceModel;
  workoutSettings?: WorkoutSettings;
  /** Recurring per-session overrides for easy runs and Sub-T intervals */
  sessionOverrides?: SessionOverrides;
  /** One-off dated per-session overrides (`YYYY-MM-DD[ap]`) */
  datedOverrides?: DatedSessionOverrides;
}

/** Target pace range in seconds per km (min = faster bound, max = slower bound). */
export interface PaceRange {
  minSecPerKm: number;
  maxSecPerKm: number;
}

/** Deterministic pace ranges for all NSA training zones. */
export interface TrainingPaceRanges {
  rep3min: PaceRange;
  rep6min: PaceRange;
  rep10min: PaceRange;
  easy: PaceRange;
  marathonPace: PaceRange;
}

/** Resolved NSA/NSM-style training paces. */
export interface TrainingPaces {
  /** Model used for the easy and regular Sub-T targets. */
  model?: PaceModel;
  /** 5K time used for the lookup (seconds) */
  fiveKSeconds: number;
  /** Sub-T pace for 3-min reps (s/km) */
  rep3min: number;
  /** Sub-T pace for 6-min reps (s/km) */
  rep6min: number;
  /** Sub-T pace for 10-min reps (s/km) */
  rep10min: number;
  /** Easy run pace (s/km) */
  easy: number;
  /** Estimated marathon race pace (s/km) — used in taper/recovery sessions */
  marathonPace: number;
  /** Optional target pace ranges per zone (derived when absent on legacy plans) */
  ranges?: TrainingPaceRanges;
}

/** Local workout completion log keyed by ISO week and marathon build week */
export interface WorkoutLog {
  /** ISO week ("YYYY-Www") -> sorted unique day indices (0=Mon .. 6=Sun) */
  weeks: Record<string, number[]>;
  /** Marathon week number ("1".."15") -> sorted unique day indices (0=Mon .. 6=Sun) */
  marathonWeeks: Record<string, number[]>;
}

/** Snapshot of a logged race, 5K, or threshold pace retest */
export interface RetestEntry {
  /** ISO 8601 timestamp when the test was recorded */
  date: string;
  /** Input mode used for this test ('race' or 'threshold'), if recorded */
  inputMode?: FitnessInputMode;
  /** Race distance used for the test, if provided */
  raceDistance?: RaceDistance;
  /** Entered race time string, if provided */
  raceTime?: string;
  /** Entered lactate threshold pace string, if provided */
  thresholdPace?: string;
  /** Unit for thresholdPace ('km' or 'mile'), if provided */
  thresholdPaceUnit?: Unit;
  /** Resolved 5K equivalent time in seconds */
  fiveKSeconds: number;
  /** Training paces snapshot for this test */
  paces: TrainingPaces;
}

/** Complete training plan saved in storage */
export interface SavedPlan {
  input: UserInput;
  paces: TrainingPaces;
  createdAt: string;
  updatedAt: string;
  workoutLog?: WorkoutLog;
  retestHistory?: RetestEntry[];
}

/** Time parsing result */
export interface ParsedTime {
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}
