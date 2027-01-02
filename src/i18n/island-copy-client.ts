/**
 * Client-safe types and pure formatting helpers for single-locale island copy.
 *
 * IMPORTANT: This module MUST NOT import src/i18n/ui.ts, src/i18n/app-ui.ts,
 * src/i18n/training-form-errors.ts, src/i18n/marathon-build.ts, or any
 * multi-locale dictionary so client island chunks stay strictly single-locale.
 */

import type { Distance, Locale, RaceDistance, Unit } from '../types';
import type { PlanValidationErrorCode } from '../lib/race-validation';
import type { DayOfWeek } from '../lib/training-plans';
import {
  formatBuildDistance,
  type MBMarathonSpecificDay,
} from '../lib/marathon-build';

export interface TrueLabsCopy {
  title: string;
  hrv: string;
  recovery: string;
  easy: string;
  more: string;
  alpha: string;
  close: string;
  langNote?: string;
}

export interface PlanErrorBoundaryCopy {
  title: string;
  body: string;
  action: string;
}

export interface ShareCardCopy {
  subtitle: string;
  fiveK: string;
  tagline: string;
  caption: string;
  rowLabels: {
    reps3: string;
    reps6: string;
    reps10: string;
    marathonPace: string;
    easyPace: string;
  };
}

export interface LivePreviewLabels {
  sampleBadge: string;
  liveBadge: string;
  tabNsa: string;
  tabVdot: string;
  outputTabsLabel: string;
  displayUnit: string;
  easySession: string;
  doubleEasySession: string;
  ctaButton: string;
  ctaCaption: string;
  supportPrompt: string;
  vdotTraining: string;
  vdotEquivalent: string;
  vdotEasy: string;
  vdotMarathon: string;
  vdotThreshold: string;
  vdotInterval: string;
  vdotRepetition: string;
  vdotOutOfRange: string;
}

export interface LivePreviewCopy {
  labels: LivePreviewLabels;
  equivLabels: Record<'42K' | '21K' | '15K' | '10K' | '5K', string>;
  shortDayNames: readonly string[];
  hoursPerWeek: string;
  totalMinutes: string;
  subTModeAria: string;
  subTTime: string;
  subTDistance: string;
  supportFloatingButton: string;
  weeklyTarget: string;
  summaryWeeklyTime: string;
  quality: string;
  morning: string;
  afternoon: string;
}

export interface TrainingFormErrorTemplates {
  MISSING_RACE_TIME: string;
  INVALID_RACE_TIME: string;
  RACE_PACE_OUT_OF_RANGE: string;
  RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE: string;
  INVALID_RACE_DISTANCE: string;
  MISSING_THRESHOLD_PACE: string;
  INVALID_THRESHOLD_PACE: string;
  THRESHOLD_PACE_OUT_OF_RANGE: string;
  INVALID_WEEKLY_HOURS: string;
  PAST_MARATHON_DATE: string;
}

export interface TrainingFormErrorCopy {
  templates: TrainingFormErrorTemplates;
  distanceLabels: Record<Distance, string>;
}

export interface TrainingFormLabels {
  inputModeLabel: string;
  modeRace: string;
  modeThreshold: string;
  raceDistance: string;
  raceTime: string;
  customDistance: string;
  customDistanceUnit: string;
  thresholdPace: string;
  thresholdPaceUnit: string;
  convertedFrom: string;
  thresholdHint: string;
  timeTrialToggle: string;
  timeTrialLabel: string;
  timeTrialHint: string;
  hint: string;
  hours: string;
  hoursHint: string;
  doubleLabel: string;
  minutes: string;
  hoursLimit: string;
  doubleHint: string;
  submit: string;
  updatePlan: string;
  cancel: string;
  marathonDateLabel: string;
  marathonDateHint: string;
  marathonLeadTimeOne: string;
  marathonLeadTimeOther: string;
}

export interface TrainingFormRaceOption {
  value: RaceDistance;
  label: string;
}

export interface PaceModelCopy {
  label: string;
  nsm: string;
  bakken: string;
  bakkenDoubles: string;
  nsmDoubles: string;
  hint: string;
  doublesHint: string;
}

export interface TrainingFormCopy {
  labels: TrainingFormLabels;
  hoursPerWeek: string;
  advancedLimit: string;
  chooseDoubles: string;
  advancedWarning: string;
  xSession: string;
  xHint: string;
  raceOptions: readonly TrainingFormRaceOption[];
  errors: TrainingFormErrorCopy;
  paceModel: PaceModelCopy;
  livePreview?: LivePreviewCopy;
}

export interface TimedMarathonCopy {
  format: string;
  original: string;
  timed: string;
  description: string;
  overBudget: string;
  goalPace: string;
}

export interface MarathonBuildClientCopy {
  labels: Record<string, string>;
  mpSteadyTemplate: string;
  title: string;
  weeks: string;
  subtitleTemplate: string;
  startsOnTemplate: string;
  lowVolumeNoteTemplate: string;
  longRunScalingNoteTemplate: string;
  longRunPeak180Label: string;
  longRunPeakMinTemplate: string;
  shortenedBuildLabel: string;
  weekHoursPillTemplate: string;
  timed: TimedMarathonCopy;
}

export const TAPER_DESC_KEYS = [
  'taper.desc.easy_normal',
  'taper.desc.subt_normal',
  'taper.desc.10k_taper_thursday',
  'taper.desc.easy_shorter_30',
  'taper.desc.easy_shorter_40',
  'taper.desc.race',
  'taper.desc.easy_shorter_20_25',
  'taper.desc.3x10_mp_reduced',
  'taper.desc.scheduled_normal_workout',
  'taper.desc.normal_long_run',
  'taper.desc.half_taper_thursday',
  'taper.desc.easy_shorter_50',
  'taper.desc.easy_shorter_30_40',
  'taper.desc.easy_or_shorter_30',
  'taper.desc.3x6_mp_reduced',
  'taper.desc.long_run_or_15_shorter',
] as const;

export const WORKOUT_EXPORT_UI_KEYS = [
  'day.monday',
  'day.tuesday',
  'day.wednesday',
  'day.thursday',
  'day.friday',
  'day.saturday',
  'day.sunday',
  'distance.10K',
  'distance.21K',
  'distance.42K',
  'export.calendarName',
  'export.date',
  'export.day',
  'export.kind',
  'export.notes',
  'export.phase',
  'export.scopeTaper10k',
  'export.scopeTaperHalf',
  'export.session',
  'export.week',
  'marathon.calendarName',
  'plan.afternoon',
  'plan.easyRun',
  'plan.gatewayIntensity',
  'plan.hoursPerWeek',
  'plan.morning',
  'plan.stepCooldown',
  'plan.stepRecoveryShort',
  'plan.stepWarmup',
  'plan.totalMinutes',
  'plan.week',
  'session.easy',
  'session.race',
  'session.rest',
  'session.threshold',
  ...TAPER_DESC_KEYS,
] as const;

export type WorkoutExportUiKey = (typeof WORKOUT_EXPORT_UI_KEYS)[number];

export interface WorkoutTextCopy {
  threshold: string;
  reference: string;
  estimatedPace: string;
  basePace: string;
  goalPace: string;
  reverse: string;
  usePlan: string;
  percent: string;
  hr: string;
  progression: string;
  last: string;
  estimate: string;
  drag: string;
  target: string;
  search: string;
  quick: string;
  duplicate: string;
  up: string;
  down: string;
  invalid: string;
  replaceAll: string;
  block: string;
  sets: string;
  between: string;
  addBlock: string;
  addStep: string;
  rest: string;
  planned: string;
  library: string;
  replace: string;
  restore: string;
  custom: string;
  create: string;
  name: string;
  reps: string;
  work: string;
  recovery: string;
  pace: string;
  save: string;
  remove: string;
  apply: string;
  only: string;
  local: string;
  error: string;
  prev: string;
  next: string;
  edit: string;
}

export interface WorkoutExportCopy {
  locale: Locale;
  ui: Record<WorkoutExportUiKey, string>;
  marathonLabels: Record<string, string>;
  mpSteadyTemplate: string;
  marathonGoalPace: string;
  mpAbbr: string;
  workouts: WorkoutTextCopy;
}

export const CALENDAR_EXPORT_ONLY_UI_KEYS = [
  'export.button',
  'export.copied',
  'export.downloadCsv',
  'export.downloadFit',
  'export.downloadFitZip',
  'export.downloadIcs',
  'export.downloadZwo',
  'export.downloadZwoZip',
  'export.downloaded',
  'export.downloadedFit',
  'export.downloadedTxt',
  'export.downloadedZip',
  'export.downloadedZwo',
  'export.help',
  'export.horizon',
  'export.includesPaceRanges',
  'export.intervalsAll',
  'export.intervalsApiKey',
  'export.intervalsApiKeyPlaceholder',
  'export.intervalsAthleteId',
  'export.intervalsAthleteIdHint',
  'export.intervalsErrorGeneric',
  'export.intervalsErrorMissingKey',
  'export.intervalsErrorNetwork',
  'export.intervalsErrorRateLimited',
  'export.intervalsErrorUnauthorized',
  'export.intervalsFallbackHint',
  'export.intervalsFindKey',
  'export.intervalsForgetKey',
  'export.intervalsHideKey',
  'export.intervalsKeyForgotten',
  'export.intervalsPreview',
  'export.intervalsRememberKey',
  'export.intervalsShowKey',
  'export.intervalsSyncButton',
  'export.intervalsSyncDesc',
  'export.intervalsSyncSuccess',
  'export.intervalsSyncTitle',
  'export.intervalsSyncing',
  'export.intervalsText',
  'export.mode',
  'export.modeAll',
  'export.modeSingle',
  'export.more',
  'export.scope1w',
  'export.scope6w',
  'export.startMonday',
  'export.startSunday',
] as const;

export type CalendarExportUiKey =
  WorkoutExportUiKey | (typeof CALENDAR_EXPORT_ONLY_UI_KEYS)[number];

export interface BuilderCopy {
  day: string;
  send: string;
  sent: string;
  sync: string;
}

export interface CalendarExportCopy {
  locale: Locale;
  ui: Record<CalendarExportUiKey, string>;
  marathonLabels: Record<string, string>;
  mpSteadyTemplate: string;
  marathonGoalPace: string;
  mpAbbr: string;
  workouts: WorkoutTextCopy;
}

export const WORKOUT_LIBRARY_ONLY_UI_KEYS = [
  'schedule.cancelSwap',
  'schedule.subTTime',
  'schedule.subTDistance',
  'schedule.undo',
] as const;

export type WorkoutLibraryUiKey =
  WorkoutExportUiKey | (typeof WORKOUT_LIBRARY_ONLY_UI_KEYS)[number];

export interface WorkoutLibraryCopy extends WorkoutExportCopy {
  ui: Record<WorkoutLibraryUiKey, string>;
}

export const WORKOUT_BUILDER_UI_KEYS = [
  ...WORKOUT_EXPORT_UI_KEYS,
  ...CALENDAR_EXPORT_ONLY_UI_KEYS,
  ...WORKOUT_LIBRARY_ONLY_UI_KEYS,
] as const;

export type WorkoutBuilderUiKey = (typeof WORKOUT_BUILDER_UI_KEYS)[number];

export interface WorkoutBuilderVdotCopy {
  calcTitle: string;
  modes: {
    label: string;
    time: string;
    pace: string;
    vdot: string;
  };
  distance: string;
  customDistance: string;
  customDistancePlaceholder: string;
  invalidCustomDistance: string;
  time: string;
  timePlaceholder: string;
  pace: string;
  pacePlaceholder: string;
  invalidPace: string;
  vdotInput: string;
  vdotPlaceholder: string;
  invalidVdot: string;
  unit: string;
  invalidTime: string;
  outOfRange: string;
  distances: {
    '1500M': string;
    '1600M': string;
    '1MI': string;
    '3K': string;
    '3200M': string;
    '2MI': string;
    '5K': string;
    '10K': string;
    '15K': string;
    '21K': string;
    '42K': string;
    custom: string;
  };
  zones: {
    threshold: { name: string };
  };
}

export interface WorkoutBuilderCopy
  extends CalendarExportCopy, WorkoutLibraryCopy {
  ui: Record<WorkoutBuilderUiKey, string>;
  builder: BuilderCopy;
  vdot: WorkoutBuilderVdotCopy;
}

export type WorkoutControlsUiKey =
  | 'plan.stepWarmup'
  | 'plan.stepCooldown'
  | 'plan.stepDefault'
  | 'plan.stepScope'
  | 'schedule.subTTime'
  | 'schedule.subTDistance'
  | 'schedule.reset';

export type WorkoutControlsCopy = Record<WorkoutControlsUiKey, string>;

export const PLAN_VIEWER_ONLY_UI_KEYS = [
  'day.mon',
  'day.tue',
  'day.wed',
  'day.thu',
  'day.fri',
  'day.sat',
  'day.sun',
  'marathon.print',
  'paceModel.bakken',
  'paceModel.bakkenDoubles',
  'paceModel.label',
  'paceModel.nsm',
  'paceModel.nsmDoubles',
  'plan.advancedWarning',
  'plan.budgetNote',
  'plan.displayModeAria',
  'plan.doubleEasy',
  'plan.easyIncludes',
  'plan.easyNote',
  'plan.easyPace',
  'plan.marathonPace',
  'plan.modeRoad',
  'plan.modeTreadmill',
  'plan.mpNote',
  'plan.mpTitle',
  'plan.nextLevel',
  'plan.normalWorkout',
  'plan.overBudget',
  'plan.quality',
  'plan.qualityWarning',
  'plan.recoveryNote',
  'plan.reps10',
  'plan.reps10Note',
  'plan.reps10Title',
  'plan.reps3',
  'plan.reps3Note',
  'plan.reps3Title',
  'plan.reps6',
  'plan.reps6Note',
  'plan.reps6Title',
  'plan.roadLabel',
  'plan.stepBreakdownAria',
  'plan.stepCooldownShort',
  'plan.stepDefault',
  'plan.stepMain',
  'plan.stepRecoveryShort',
  'plan.stepScope',
  'plan.stepWarmupShort',
  'plan.summaryAtTargetPaces',
  'plan.summaryBarAria',
  'plan.summaryEasyShare',
  'plan.summaryEstDistance',
  'plan.summaryMinutes',
  'plan.summaryRegion',
  'plan.summarySubTQuality',
  'plan.summarySubTShare',
  'plan.summarySubTSub',
  'plan.summaryWeeklyTime',
  'plan.title',
  'plan.treadmillLabel',
  'plan.unitKmh',
  'plan.unitMph',
  'plan.weeklyTarget',
  'plan.xBlocked',
  'plan.xHint',
  'schedule.adjacentWarningBody',
  'schedule.adjacentWarningTitle',
  'schedule.cancelSwap',
  'schedule.cardTitle',
  'schedule.controls',
  'schedule.days',
  'schedule.daysAria',
  'schedule.daysShort',
  'schedule.longRun',
  'schedule.longRunAria',
  'schedule.reorderAria',
  'schedule.reset',
  'schedule.restSubtitle',
  'schedule.selectSwapAria',
  'schedule.subTDistance',
  'schedule.subTMode',
  'schedule.subTModeAria',
  'schedule.subTTime',
  'schedule.swap',
  'schedule.swapHere',
  'schedule.swapWithAria',
  'schedule.undo',
  'schedule.weekStart',
  'schedule.weekStartAria',
  'taper.tab',
  'taper.title.10k',
  'taper.title.half',
  'taper.title.recovery10k',
  'taper.title.recoveryHalf',
] as const;

export const PLAN_VIEWER_UI_KEYS = [
  ...WORKOUT_EXPORT_UI_KEYS,
  ...CALENDAR_EXPORT_ONLY_UI_KEYS,
  ...PLAN_VIEWER_ONLY_UI_KEYS,
] as const;

export type PlanViewerUiKey = (typeof PLAN_VIEWER_UI_KEYS)[number];

export interface PlanViewerTextCopy {
  empty: string;
  create: string;
  paces: string;
  marathon: string;
  share: string;
  copied: string;
  image: string;
  editInputs: string;
  reset: string;
  confirmReset: string;
  sharePlan: string;
  shareImage: string;
  linkCopied: string;
  shareFailed: string;
  imageShared: string;
  imageDownloaded: string;
  imageFailed: string;
  unit: string;
  wucd: string;
  recovery: string;
}

export interface PlanViewerRecoveryCopy {
  invalidLinkTitle: string;
  invalidLinkBody: string;
  invalidLinkFallbackTitle: string;
  invalidLinkFallbackBody: string;
  corruptStorageTitle: string;
  corruptStorageBody: string;
  createNew: string;
}

export interface SessionOverrideCopy {
  scopeLabel: string;
  scopeWeekly: string;
  scopeDated: string;
  modifiedOne: string;
  modifiedMany: string;
  resetAll: string;
  resetSession: string;
  joinEasySessions: string;
  splitEasySessions: string;
  editSession: string;
  doneEditing: string;
  moveDay: string;
  editedBadge: string;
  wasMinutes: string;
  baseSummary: string;
  repsLabel: string;
  repDurationLabel: string;
  repDistanceLabel: string;
  recoveryLabel: string;
  paceFamilyLabel: string;
  familyShort: string;
  familyMedium: string;
  familyLong: string;
  templatesBtn: string;
  fullBuilderBtn: string;
  balanceTitle: string;
  balanceIncrease: string;
  balanceDecrease: string;
  balanceEvenAdd: string;
  balanceEvenReduce: string;
  balancePickDay: string;
  balanceKeepEasy: string;
  balanceApply: string;
  balanceCapped: string;
  qualityHighHint: string;
  qualityLowHint: string;
  easyDurationAria: string;
  subTEditorAria: string;
  durationMinShort: string;
  recoverySecShort: string;
}

export interface PlanViewerCopy {
  ui: Record<PlanViewerUiKey, string>;
  text: PlanViewerTextCopy;
  recovery: PlanViewerRecoveryCopy;
  dayLabels: Record<DayOfWeek, string>;
  mpAbbr: string;
  marathonBuild: MarathonBuildClientCopy;
  errorBoundary: PlanErrorBoundaryCopy;
  trainingForm: TrainingFormCopy;
  trueLabs: TrueLabsCopy;
  shareCard: ShareCardCopy;
  workouts: WorkoutTextCopy;
  sessionOverrides: SessionOverrideCopy;
}

export interface WeeklySummaryBarCopy {
  'plan.summarySubTShare': string;
  'plan.summaryEasyShare': string;
  'plan.summaryBarAria': string;
  'plan.quality': string;
}

// ---------------------------------------------------------------------------
// Pure client-safe formatters (zero multi-locale dictionary imports)
// ---------------------------------------------------------------------------

const DISTANCE_TIME_EXAMPLES: Record<Distance, { fast: string; slow: string }> =
  {
    '42K': { fast: '3:00:00', slow: '4:00:00' },
    '21K': { fast: '1:25:00', slow: '1:50:00' },
    '15K': { fast: '1:00:00', slow: '1:15:00' },
    '10K': { fast: '38:00', slow: '50:00' },
    '5K': { fast: '18:30', slow: '24:00' },
    '2MI': { fast: '11:30', slow: '15:30' },
    '3200M': { fast: '11:30', slow: '15:30' },
    '3K': { fast: '10:30', slow: '14:00' },
    '1MI': { fast: '5:30', slow: '7:30' },
    '1600M': { fast: '5:30', slow: '7:30' },
    '1500M': { fast: '5:00', slow: '7:00' },
  };

const THRESHOLD_PACE_EXAMPLES: Record<Unit, { fast: string; slow: string }> = {
  km: { fast: '3:45/km', slow: '5:30/km' },
  mile: { fast: '6:00/mi', slow: '8:50/mi' },
};

export function formatWeeklyPlanLabelWithUnit(
  label: string,
  locale: Locale,
  hoursPerWeek: string,
): string {
  const numbers = new Intl.NumberFormat(locale);
  return label
    .replace('h/week', hoursPerWeek)
    .replace(/\d+\.\d+/g, (value) => numbers.format(Number(value)));
}

export function formatTrainingFormError(
  code: PlanValidationErrorCode,
  copy: TrainingFormErrorCopy,
  options?: { distance?: RaceDistance; distanceLabel?: string; unit?: Unit },
): string {
  const messages = copy.templates;

  if (code === 'RACE_PACE_OUT_OF_RANGE') {
    const distance = options?.distance;
    if (distance && distance !== 'custom') {
      const examples = DISTANCE_TIME_EXAMPLES[distance];
      const label = options?.distanceLabel ?? copy.distanceLabels[distance];
      return messages.RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE.replace(
        '{distance}',
        label,
      )
        .replace('{fast}', examples.fast)
        .replace('{slow}', examples.slow);
    }
    return messages.RACE_PACE_OUT_OF_RANGE;
  }

  if (code === 'THRESHOLD_PACE_OUT_OF_RANGE') {
    const examples = THRESHOLD_PACE_EXAMPLES[options?.unit ?? 'km'];
    return messages.THRESHOLD_PACE_OUT_OF_RANGE.replace(
      '{fast}',
      examples.fast,
    ).replace('{slow}', examples.slow);
  }

  return messages[code];
}

export function formatMarathonLeadTime(
  one: string,
  other: string,
  weeks: number,
): string {
  return (weeks === 1 ? one : other).replace('{weeks}', String(weeks));
}

export function localizeMarathonTextWithCopy(
  text: string,
  labels: Record<string, string>,
): string {
  return labels[text] ?? text;
}

export function formatMarathonPaceNoteWithCopy(
  day: MBMarathonSpecificDay,
  unit: 'km' | 'mile',
  copy: Pick<MarathonBuildClientCopy, 'labels' | 'mpSteadyTemplate'>,
  custom = false,
): string | undefined {
  if (!day.paceNote) return undefined;
  if (day.warmupCooldownMin !== undefined && day.reps === 1) {
    const wuCd = Math.round(day.warmupCooldownMin / 2);
    const dist = formatBuildDistance(day.distanceM, unit, false);
    const note = copy.mpSteadyTemplate
      .replaceAll('{wuCd}', String(wuCd))
      .replace('{dist}', dist);
    return custom ? note.split(' + ')[1] : note;
  }
  const note = localizeMarathonTextWithCopy(day.paceNote, copy.labels);
  return custom ? note.split('. ')[0] : note;
}

export function formatMarathonShortenedBanner(
  label: string,
  totalWeeks: number,
  tierLabel: string,
  locale: Locale,
  startDate?: string,
): string {
  const length = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'week',
    unitDisplay: 'long',
  }).format(totalWeeks);
  return [label, length, tierLabel, startDate].filter(Boolean).join(' · ');
}

export function formatMarathonLongRunScalingNote(
  copy: MarathonBuildClientCopy,
  peakMin: number,
): string {
  const peak =
    peakMin === 180
      ? copy.longRunPeak180Label
      : copy.longRunPeakMinTemplate.replace('{peakMin}', String(peakMin));
  return copy.longRunScalingNoteTemplate.replace('{peak}', peak);
}

export function formatMarathonWeekHoursPill(
  template: string,
  hours: number,
  locale: Locale,
): string {
  const raw = hours.toFixed(1);
  const formatted =
    locale === 'it' ||
    locale === 'pt-BR' ||
    locale === 'es' ||
    locale === 'de' ||
    locale === 'fr'
      ? raw.replace('.', ',')
      : raw;
  return template.replace('{hours}', formatted);
}
