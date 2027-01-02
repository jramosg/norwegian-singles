/**
 * TrainingForm: React island
 * Collects a race result, weekly hours, and unit, then saves plan and redirects.
 */

import {
  type SubmitEvent,
  useEffect,
  useState,
  useId,
  useMemo,
  useRef,
} from 'react';
import './TrainingForm.css';
import LivePreview from './LivePreview';
import {
  type FitnessInputMode,
  type PaceModel,
  type SavedPlan,
  type SubTMode,
  type UserInput,
  type Locale,
  type RaceDistance,
  type Unit,
  type VolumeMode,
} from '../../types';
import {
  convertDistanceString,
  convertPaceString,
  formatPace,
  formatTimeInput,
  KM_PER_MILE,
} from '../../lib/paces';
import { createPlan, resolvePaceModel } from '../../lib/plan-generator';
import {
  getLocalTodayISO,
  PlanValidationError,
} from '../../lib/race-validation';
import {
  focusFirstInvalidField,
  isValidWeeklyDistance,
  mapErrorCodeToField,
  maxCustomDistanceForUnit,
  minCustomDistanceForUnit,
  isValidWeeklyHours,
  MIN_PLAN_HOURS,
  MAX_PLAN_HOURS,
  validateTrainingFormInput,
  type TrainingFormField,
  type TrainingFormFieldErrors,
} from '../../lib/training-form-validation';
import { savePlan } from '../../lib/storage';
import { encodePlanInput } from '../../lib/plan-url';
import { getAvailableBuildWeeks } from '../../lib/marathon-build';
import {
  applySubTModeToWeeklyPlan,
  MAX_DOUBLE_HOURS,
  PLAN_HOURS,
  buildAdaptedWeeklyPlan,
  getPlanByHours,
} from '../../lib/training-plans';
import {
  computeLivePreview,
  DEFAULT_SAMPLE_RACE_DISTANCE,
  DEFAULT_SAMPLE_RACE_TIME,
} from '../../lib/live-preview';
import {
  computeWeeklyVolume,
  formatEstimatedDistance,
  getPlanByWeeklyDistance,
  getWeeklyDistanceValidationBounds,
} from '../../lib/weekly-volume';
import { trackEvent } from '../../lib/analytics';
import { useTranslations, formatWeeklyPlanLabel } from '../../i18n/ui';
import { resolveInitialFormValues } from '../../lib/form-defaults';
import { getTrainingFormErrorMessage } from '../../i18n/training-form-errors';
import PaceModelField from './PaceModelField';

interface Props {
  title?: string;
  locale: Locale;
  initialValues?: Partial<UserInput>;
  onSubmitPlan?: (plan: SavedPlan) => void;
  onCancel?: () => void;
  compact?: boolean;
}

const RACE_OPTIONS = [
  {
    value: '42K',
    labels: {
      en: 'Marathon',
      it: 'Maratona',
      'pt-BR': 'Maratona',
      es: 'Maratón',
      ko: '마라톤',
      de: 'Marathon',
      fr: 'Marathon',
    },
  },
  {
    value: '21K',
    labels: {
      en: 'Half-Marathon',
      it: 'Mezza maratona',
      'pt-BR': 'Meia maratona',
      es: 'Media maratón',
      ko: '하프 마라톤',
      de: 'Halbmarathon',
      fr: 'Semi-marathon',
    },
  },
  {
    value: '15K',
    labels: {
      en: '15K',
      it: '15K',
      'pt-BR': '15K',
      es: '15K',
      ko: '15K',
      de: '15K',
      fr: '15K',
    },
  },
  {
    value: '10K',
    labels: {
      en: '10K',
      it: '10K',
      'pt-BR': '10K',
      es: '10K',
      ko: '10K',
      de: '10K',
      fr: '10K',
    },
  },
  {
    value: '5K',
    labels: {
      en: '5K',
      it: '5K',
      'pt-BR': '5K',
      es: '5K',
      ko: '5K',
      de: '5K',
      fr: '5K',
    },
  },
  {
    value: '2MI',
    labels: {
      en: '2Mi',
      it: '2Mi',
      'pt-BR': '2Mi',
      es: '2 mi',
      ko: '2마일',
      de: '2 mi',
      fr: '2 mi',
    },
  },
  {
    value: '3200M',
    labels: {
      en: '3200m',
      it: '3200m',
      'pt-BR': '3200m',
      es: '3200 m',
      ko: '3200m',
      de: '3200 m',
      fr: '3200 m',
    },
  },
  {
    value: '3K',
    labels: {
      en: '3K',
      it: '3K',
      'pt-BR': '3K',
      es: '3K',
      ko: '3K',
      de: '3K',
      fr: '3K',
    },
  },
  {
    value: '1MI',
    labels: {
      en: '1Mi',
      it: '1Mi',
      'pt-BR': '1Mi',
      es: '1 mi',
      ko: '1마일',
      de: '1 mi',
      fr: '1 mi',
    },
  },
  {
    value: '1600M',
    labels: {
      en: '1600m',
      it: '1600m',
      'pt-BR': '1600m',
      es: '1600 m',
      ko: '1600m',
      de: '1600 m',
      fr: '1600 m',
    },
  },
  {
    value: '1500M',
    labels: {
      en: '1500m',
      it: '1500m',
      'pt-BR': '1500m',
      es: '1500 m',
      ko: '1500m',
      de: '1500 m',
      fr: '1500 m',
    },
  },
  {
    value: 'custom',
    labels: {
      en: 'Other',
      it: 'Altra',
      'pt-BR': 'Outra',
      es: 'Otra',
      ko: '기타',
      de: 'Andere',
      fr: 'Autre',
    },
  },
] as const satisfies ReadonlyArray<{
  value: RaceDistance;
  labels: Record<Locale, string>;
}>;

export interface ThresholdUnitConversionResult {
  thresholdPace: string;
  timeTrialDistanceRaw: string;
  convertedFrom: { pace: string; unit: Unit } | null;
}

/**
 * Convert threshold pace and optional 30-min time trial distance when switching Pace unit.
 * When a valid positive time trial distance is present, derives thresholdPace from the
 * converted distance so the time-trial summary equation stays synchronized.
 */
export function convertThresholdInputsOnUnitChange({
  thresholdPace,
  timeTrialDistanceRaw,
  fromUnit,
  toUnit,
}: {
  thresholdPace: string;
  timeTrialDistanceRaw: string;
  fromUnit: Unit;
  toUnit: Unit;
}): ThresholdUnitConversionResult {
  if (fromUnit === toUnit) {
    return {
      thresholdPace,
      timeTrialDistanceRaw,
      convertedFrom: null,
    };
  }

  const trimmedDistance = timeTrialDistanceRaw.trim();
  const parsedDistance = trimmedDistance ? Number(trimmedDistance) : Number.NaN;
  const hasValidDistance =
    Number.isFinite(parsedDistance) && parsedDistance > 0;
  const nextTimeTrialDistanceRaw = hasValidDistance
    ? convertDistanceString(timeTrialDistanceRaw, fromUnit, toUnit)
    : timeTrialDistanceRaw;

  const parsedNextDistance = hasValidDistance
    ? Number(nextTimeTrialDistanceRaw)
    : Number.NaN;
  const nextThresholdPace =
    hasValidDistance &&
    Number.isFinite(parsedNextDistance) &&
    parsedNextDistance > 0
      ? formatPace(1800 / parsedNextDistance, 'km')
      : convertPaceString(thresholdPace, fromUnit, toUnit);

  const previousPace = thresholdPace.trim();
  const convertedFrom =
    previousPace && nextThresholdPace !== thresholdPace
      ? { pace: previousPace, unit: fromUnit }
      : null;

  return {
    thresholdPace: nextThresholdPace,
    timeTrialDistanceRaw: nextTimeTrialDistanceRaw,
    convertedFrom,
  };
}

export default function TrainingForm({
  locale,
  initialValues,
  onSubmitPlan,
  onCancel,
  title,
  compact = false,
}: Props) {
  const initial = resolveInitialFormValues(initialValues);
  const [inputMode, setInputMode] = useState<FitnessInputMode>(
    initial.inputMode ?? 'race',
  );
  const [raceDistance, setRaceDistance] = useState<RaceDistance>(
    initial.raceDistance,
  );
  const [raceTime, setRaceTime] = useState(initial.raceTime);
  const [customDistanceRaw, setCustomDistanceRaw] = useState(
    initial.customDistanceRaw,
  );
  const [customDistanceUnit, setCustomDistanceUnit] = useState<Unit>(
    initial.customDistanceUnit,
  );
  const [thresholdPace, setThresholdPace] = useState(
    initial.thresholdPace ?? '',
  );
  const [thresholdPaceUnit, setThresholdPaceUnit] = useState<Unit>(
    initial.thresholdPaceUnit ?? initial.unit,
  );
  const [showTimeTrial, setShowTimeTrial] = useState(false);
  const [timeTrialDistanceRaw, setTimeTrialDistanceRaw] = useState('');
  const [conversionNote, setConversionNote] = useState('');
  const initialMinutes = Math.round(Number(initial.weeklyHoursRaw) * 60);
  const [hoursRaw, setHoursRaw] = useState(
    String(Math.floor(initialMinutes / 60)),
  );
  const [minutesRaw, setMinutesRaw] = useState(String(initialMinutes % 60));
  const [volumeMode, setVolumeMode] = useState<VolumeMode>(
    initial.volumeMode === 'distance' ? 'distance' : 'hours',
  );
  const [weeklyDistanceRaw, setWeeklyDistanceRaw] = useState(
    initial.weeklyDistanceRaw ?? '',
  );
  const [localUnit, setUnit] = useState<'km' | 'mile'>(initial.unit);
  const unit = compact ? initial.unit : localUnit;
  const [marathonDate, setMarathonDate] = useState(initial.marathonDate);
  const [subTMode, setSubTMode] = useState<SubTMode>(
    initialValues?.subTMode === 'distance' ? 'distance' : 'time',
  );
  const [paceModel, setPaceModel] = useState<PaceModel>(() =>
    resolvePaceModel(initialValues ?? {}),
  );
  const paceModelTouchedRef = useRef(Boolean(initialValues?.paceModel));
  const [fieldErrors, setFieldErrors] = useState<TrainingFormFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);
  const startedRef = useRef(false);
  const raceTimeRef = useRef<HTMLInputElement>(null);
  const customDistanceRef = useRef<HTMLInputElement>(null);
  const thresholdPaceRef = useRef<HTMLInputElement>(null);
  const marathonDateRef = useRef<HTMLInputElement>(null);
  const hoursRef = useRef<HTMLInputElement>(null);
  const hoursErrorId = useId();
  const hoursLimitId = useId();
  const hoursId = useId();
  const raceDistanceId = useId();
  const raceTimeId = useId();
  const raceTimeErrorId = useId();
  const customDistanceId = useId();
  const customDistanceErrorId = useId();
  const thresholdPaceId = useId();
  const thresholdPaceErrorId = useId();
  const thresholdUnitLabelId = useId();
  const timeTrialPanelId = useId();
  const timeTrialDistanceId = useId();
  const marathonDateId = useId();
  const marathonDateErrorId = useId();
  // Earliest selectable marathon date: today in the user's local calendar.
  const todayISO = getLocalTodayISO();
  const marathonWeeks = marathonDate
    ? marathonDate === initialValues?.marathonDate
      ? (initialValues.marathonWeeks ?? 15)
      : getAvailableBuildWeeks(marathonDate)
    : undefined;

  const minutes = Number(minutesRaw);
  const weeklyHours =
    hoursRaw &&
    Number.isInteger(Number(hoursRaw)) &&
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes < 60
      ? (Number(hoursRaw) * 60 + minutes) / 60
      : NaN;
  const weeklyHoursRaw = String(weeklyHours);
  const t = useTranslations(locale);
  const [useDoubles, setUseDoubles] = useState(
    initialValues?.doubleThreshold ?? false,
  );
  const [useX, setUseX] = useState(initialValues?.xSession ?? false);
  const xHintId = useId();
  const customDistance = parseFloat(customDistanceRaw);
  const customDistanceMin = minCustomDistanceForUnit(customDistanceUnit);
  const customDistanceMax = maxCustomDistanceForUnit(customDistanceUnit);

  const activePaces = useMemo(() => {
    const fitnessInput: UserInput =
      inputMode === 'threshold'
        ? {
            inputMode: 'threshold',
            thresholdPace: thresholdPace || undefined,
            thresholdPaceUnit,
            weeklyHours: 6,
            unit,
            ...(paceModel === 'bakken' ? { paceModel } : {}),
          }
        : {
            raceDistance,
            raceTime: raceTime || undefined,
            customDistance:
              raceDistance === 'custom' && Number.isFinite(customDistance)
                ? customDistance
                : undefined,
            customDistanceUnit:
              raceDistance === 'custom' ? customDistanceUnit : undefined,
            weeklyHours: 6,
            unit,
            ...(paceModel === 'bakken' ? { paceModel } : {}),
          };
    try {
      return createPlan(fitnessInput).paces;
    } catch {
      return createPlan({
        raceDistance: DEFAULT_SAMPLE_RACE_DISTANCE,
        raceTime: DEFAULT_SAMPLE_RACE_TIME,
        weeklyHours: 6,
        unit,
        ...(paceModel === 'bakken' ? { paceModel } : {}),
      }).paces;
    }
  }, [
    customDistance,
    customDistanceUnit,
    inputMode,
    paceModel,
    raceDistance,
    raceTime,
    thresholdPace,
    thresholdPaceUnit,
    unit,
  ]);

  const distanceBounds = useMemo(
    () => getWeeklyDistanceValidationBounds(activePaces, unit),
    [activePaces, unit],
  );

  const weeklyDistance = weeklyDistanceRaw.trim()
    ? Number(weeklyDistanceRaw)
    : Number.NaN;
  const distanceMatchedPlan = useMemo(
    () => getPlanByWeeklyDistance(weeklyDistance, activePaces, unit).plan,
    [activePaces, unit, weeklyDistance],
  );
  const effectiveHours =
    volumeMode === 'distance' ? distanceMatchedPlan.hours : weeklyHours;
  const validHours =
    volumeMode === 'distance'
      ? isValidWeeklyDistance(weeklyDistance, distanceBounds)
      : isValidWeeklyHours(weeklyHours, useDoubles);
  const doubleThreshold = validHours && effectiveHours >= 9 && useDoubles;
  const prevDoubleThresholdRef = useRef(doubleThreshold);
  useEffect(() => {
    if (prevDoubleThresholdRef.current === doubleThreshold) return;
    prevDoubleThresholdRef.current = doubleThreshold;
    if (!paceModelTouchedRef.current) {
      setPaceModel(doubleThreshold ? 'bakken' : 'nsm');
    }
  }, [doubleThreshold]);
  const xSession =
    doubleThreshold && useX && (initialValues?.runDays ?? 7) >= 6;
  const isExactPreset = PLAN_HOURS.some(
    (h) => Math.abs(h - weeklyHours) < 1e-6,
  );
  const matchedPlan =
    volumeMode === 'distance'
      ? doubleThreshold
        ? buildAdaptedWeeklyPlan(distanceMatchedPlan.hours, {
            doubleThreshold,
            xSession,
          })
        : distanceMatchedPlan
      : validHours && (!isExactPreset || weeklyHours > 9 || doubleThreshold)
        ? buildAdaptedWeeklyPlan(weeklyHours, { doubleThreshold, xSession })
        : getPlanByHours(weeklyHours);

  const hintPlan =
    compact && initialValues?.runDays
      ? buildAdaptedWeeklyPlan(effectiveHours, {
          ...initialValues,
          doubleThreshold,
          xSession,
        })
      : matchedPlan;
  const hintVolume = useMemo(
    () =>
      computeWeeklyVolume(
        applySubTModeToWeeklyPlan(hintPlan, activePaces, subTMode),
        activePaces,
      ),
    [activePaces, hintPlan, subTMode],
  );
  const hintEstimatedDistance = formatEstimatedDistance(
    hintVolume.distanceKm,
    unit,
    locale,
  );

  const handleVolumeModeChange = (nextMode: VolumeMode) => {
    if (nextMode === volumeMode) return;
    clearFieldError('weeklyHours');
    if (nextMode === 'distance') {
      const currentDist =
        unit === 'mile' ? hintVolume.distanceMi : hintVolume.distanceKm;
      setWeeklyDistanceRaw(String(Math.round(currentDist)));
    } else {
      const mins = Math.round(matchedPlan.hours * 60);
      setHoursRaw(String(Math.floor(mins / 60)));
      setMinutesRaw(String(mins % 60));
    }
    setVolumeMode(nextMode);
  };

  const seoPage = useMemo(
    () =>
      typeof document === 'undefined'
        ? ''
        : document.documentElement.dataset.seoPage || window.location.pathname,
    [],
  );

  const baseInput = useMemo<UserInput>(() => {
    const volumeFields =
      volumeMode === 'distance' &&
      Number.isFinite(weeklyDistance) &&
      weeklyDistance > 0
        ? { volumeMode: 'distance' as const, weeklyDistance }
        : {};
    const paceModelField = doubleThreshold
      ? paceModel === 'nsm'
        ? { paceModel: 'nsm' as const }
        : { paceModel: 'bakken' as const }
      : paceModel === 'bakken'
        ? { paceModel: 'bakken' as const }
        : {};
    return inputMode === 'threshold'
      ? {
          inputMode: 'threshold',
          thresholdPace: thresholdPace || undefined,
          thresholdPaceUnit,
          weeklyHours: matchedPlan.hours,
          ...volumeFields,
          ...(doubleThreshold ? { doubleThreshold: true } : {}),
          ...(xSession ? { xSession: true } : {}),
          unit,
          marathonDate: marathonDate || undefined,
          marathonWeeks,
          ...paceModelField,
          ...(subTMode === 'distance' ? { subTMode } : {}),
        }
      : {
          raceDistance,
          raceTime: raceTime || undefined,
          customDistance:
            raceDistance === 'custom' && Number.isFinite(customDistance)
              ? customDistance
              : undefined,
          customDistanceUnit:
            raceDistance === 'custom' ? customDistanceUnit : undefined,
          customDistanceKm:
            raceDistance === 'custom' && Number.isFinite(customDistance)
              ? customDistance * (customDistanceUnit === 'mile' ? 1.609344 : 1)
              : undefined,
          weeklyHours: matchedPlan.hours,
          ...volumeFields,
          ...(doubleThreshold ? { doubleThreshold: true } : {}),
          ...(xSession ? { xSession: true } : {}),
          unit,
          marathonDate: marathonDate || undefined,
          marathonWeeks,
          ...paceModelField,
          ...(subTMode === 'distance' ? { subTMode } : {}),
        };
  }, [
    customDistance,
    customDistanceUnit,
    doubleThreshold,
    inputMode,
    marathonDate,
    marathonWeeks,
    matchedPlan.hours,
    paceModel,
    raceDistance,
    raceTime,
    subTMode,
    thresholdPace,
    thresholdPaceUnit,
    unit,
    volumeMode,
    weeklyDistance,
    xSession,
  ]);

  const trackFormStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackEvent('training_form_start', {
      locale,
      raceDistance: inputMode === 'threshold' ? 'threshold' : raceDistance,
      seoPage,
    });
  };

  const raceTimePlaceholder = 'mm:ss / h:mm:ss';

  const clearFieldError = (...fields: TrainingFormField[]) => {
    setFieldErrors((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const field of fields) {
        if (next[field]) {
          delete next[field];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  const focusField = (field: TrainingFormField | null) => {
    focusFirstInvalidField(field, {
      raceTime: raceTimeRef.current,
      customDistance: customDistanceRef.current,
      thresholdPace: thresholdPaceRef.current,
      weeklyHours: hoursRef.current,
      marathonDate: marathonDateRef.current,
    });
  };

  const raceTimeError = fieldErrors.raceTime
    ? getTrainingFormErrorMessage(fieldErrors.raceTime, locale, {
        distance: raceDistance,
        distanceLabel: RACE_OPTIONS.find(
          (option) => option.value === raceDistance,
        )?.labels[locale],
      })
    : '';
  const customDistanceError = fieldErrors.customDistance
    ? getTrainingFormErrorMessage(fieldErrors.customDistance, locale)
    : '';
  const thresholdPaceError = fieldErrors.thresholdPace
    ? getTrainingFormErrorMessage(fieldErrors.thresholdPace, locale, {
        unit: thresholdPaceUnit,
      })
    : '';
  const hoursError = validHours
    ? ''
    : volumeMode === 'distance'
      ? getTrainingFormErrorMessage('INVALID_WEEKLY_DISTANCE', locale, {
          unit,
          minDistance: distanceBounds.min,
          maxDistance: distanceBounds.max,
        })
      : weeklyHours > MAX_DOUBLE_HOURS
        ? t('plan.advancedLimit')
        : weeklyHours > MAX_PLAN_HOURS
          ? t('plan.chooseDoubles')
          : getTrainingFormErrorMessage('INVALID_WEEKLY_HOURS', locale);
  const marathonDateError = fieldErrors.marathonDate
    ? getTrainingFormErrorMessage(fieldErrors.marathonDate, locale)
    : '';

  const timeTrialDistance = parseFloat(timeTrialDistanceRaw);
  const computedTimeTrialPace =
    Number.isFinite(timeTrialDistance) && timeTrialDistance > 0
      ? formatPace(1800 / timeTrialDistance, 'km')
      : '';

  const handleTimeTrialDistanceChange = (rawValue: string) => {
    setConversionNote('');
    setTimeTrialDistanceRaw(rawValue);
    const parsedDistance = parseFloat(rawValue);
    if (Number.isFinite(parsedDistance) && parsedDistance > 0) {
      const paceStr = formatPace(1800 / parsedDistance, 'km');
      setThresholdPace(paceStr);
      clearFieldError('thresholdPace');
    }
  };

  const submitForm = () => {
    const { errors, firstInvalidField } = validateTrainingFormInput({
      inputMode,
      raceDistance,
      raceTime,
      customDistanceRaw,
      customDistanceUnit,
      thresholdPace,
      thresholdPaceUnit,
      weeklyHoursRaw,
      volumeMode,
      weeklyDistanceRaw,
      weeklyDistanceBounds: distanceBounds,
      doubleThreshold,
      marathonDate,
    });

    if (firstInvalidField) {
      setFieldErrors(errors);
      focusField(firstInvalidField);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      // Older 10K-only plans use a different 5K estimate. Keep the original
      // input (and its scheduled replacements) when the race result is unchanged.
      const legacyRaceUnchanged =
        initialValues &&
        !initialValues.raceDistance &&
        !initialValues.raceTime &&
        (initialValues.time5K || initialValues.time10K) &&
        inputMode === 'race' &&
        raceDistance === initial.raceDistance &&
        raceTime === initial.raceTime;
      const input: UserInput = legacyRaceUnchanged
        ? {
            ...baseInput,
            raceDistance: undefined,
            raceTime: undefined,
            time5K: initialValues.time5K,
            time10K: initialValues.time10K,
          }
        : baseInput;
      const plan = createPlan(input);
      if (!onSubmitPlan) savePlan(plan);
      trackEvent('training_plan_generate', {
        locale,
        raceDistance: inputMode === 'threshold' ? 'threshold' : raceDistance,
        weeklyHours: matchedPlan.hours,
        hasMarathonDate: Boolean(marathonDate),
        seoPage,
      });
      if (onSubmitPlan) {
        onSubmitPlan(plan);
        setSubmitting(false);
        return;
      }
      // Encode the input in the URL so the plan is shareable / bookmarkable.
      const view = input.marathonDate
        ? { tab: 'marathon' as const }
        : undefined;
      window.location.href = `/${locale}/plan?${encodePlanInput(input, view)}`;
    } catch (err) {
      const code =
        err instanceof PlanValidationError
          ? err.code
          : inputMode === 'threshold'
            ? 'INVALID_THRESHOLD_PACE'
            : 'INVALID_RACE_TIME';
      const field = mapErrorCodeToField(code);
      setFieldErrors({ [field]: code });
      setSubmitting(false);
      focusField(field);
    }
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitForm();
  };

  const T = {
    en: {
      inputModeLabel: 'Fitness input mode',
      modeRace: 'Race result',
      modeThreshold: 'Threshold pace',
      raceDistance: 'Race distance',
      raceTime: 'Recent race time',
      customDistance: 'Custom distance',
      customDistanceUnit: 'Custom distance unit',
      thresholdPace: 'Threshold pace (LT2)',
      thresholdPaceUnit: 'Pace unit',
      convertedFrom: 'Converted from {pace}/{unit}',
      thresholdHint:
        'Enter your lactate threshold (LT2) pace from a GPS watch, lab test, or 30-minute time trial.',
      timeTrialToggle: 'Calculate from 30-min time trial',
      timeTrialLabel: 'Distance covered in 30 minutes',
      timeTrialHint: '30 min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Use a recent race. 5K or 10K usually gives the most precise paces.',
      hours: 'Weekly volume',
      volumeModeLabel: 'Weekly volume unit',
      volumeHours: 'Hours',
      kmPerWeek: 'km/week',
      milesPerWeek: 'mi/week',
      tiersRange: '3.5–12 h/week tiers',
      hoursHint: 'Nearest plan:',
      doubleLabel: 'Double threshold',
      minutes: 'Minutes',
      hoursLimit: 'Single threshold. Extra time goes to easy runs.',
      doubleHint:
        'Long reps in the morning, short reps in the afternoon. Easy doubles between days. The marathon plan stays separate.',
      submit: 'Generate plan',
      updatePlan: 'Update plan',
      cancel: 'Cancel',
      marathonDateLabel: 'Marathon date (optional)',
      marathonDateHint: 'Generates a 15-week build plan.',
      marathonLeadTime: (weeks: number) =>
        `Shortened build: ${weeks} ${weeks === 1 ? 'week' : 'weeks'}, ending on race day.`,
    },
    it: {
      inputModeLabel: 'Modalità di inserimento forma',
      modeRace: 'Risultato di gara',
      modeThreshold: 'Ritmo di soglia',
      raceDistance: 'Distanza di gara',
      raceTime: 'Tempo di gara recente',
      customDistance: 'Distanza personalizzata',
      customDistanceUnit: 'Unità della distanza personalizzata',
      thresholdPace: 'Ritmo di soglia (LT2)',
      thresholdPaceUnit: 'Unità del ritmo',
      convertedFrom: 'Convertito da {pace}/{unit}',
      thresholdHint:
        'Inserisci il tuo ritmo di soglia anaerobica (LT2) da orologio GPS, test del lattato o test sui 30 minuti.',
      timeTrialToggle: 'Calcola da un test di 30 min',
      timeTrialLabel: 'Distanza coperta in 30 minuti',
      timeTrialHint: '30 min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Usa un risultato recente. I 5 o 10 km di solito danno i ritmi più precisi.',
      hours: 'Volume settimanale',
      volumeModeLabel: 'Unità del volume settimanale',
      volumeHours: 'Ore',
      kmPerWeek: 'km/settimana',
      milesPerWeek: 'mi/settimana',
      tiersRange: 'Livelli 3,5–12 h/settimana',
      hoursHint: 'Piano più vicino:',
      doubleLabel: 'Doppia soglia',
      minutes: 'Minuti',
      hoursLimit: 'Soglia singola. Il tempo in più va alle corse facili.',
      doubleHint:
        'Ripetute lunghe al mattino e brevi al pomeriggio. Due corse facili nei giorni intermedi. Il piano maratona resta separato.',
      submit: 'Genera il piano',
      updatePlan: 'Aggiorna piano',
      cancel: 'Annulla',
      marathonDateLabel: 'Data della maratona (facoltativa)',
      marathonDateHint: 'Genera un programma di preparazione di 15 settimane.',
      marathonLeadTime: (weeks: number) =>
        `Preparazione ridotta: ${weeks} ${weeks === 1 ? 'settimana' : 'settimane'} fino alla gara.`,
    },
    'pt-BR': {
      inputModeLabel: 'Modo de entrada de condicionamento',
      modeRace: 'Resultado de prova',
      modeThreshold: 'Ritmo de limiar',
      raceDistance: 'Distância da prova',
      raceTime: 'Tempo de prova recente',
      customDistance: 'Distância personalizada',
      customDistanceUnit: 'Unidade da distância personalizada',
      thresholdPace: 'Ritmo de limiar (LT2)',
      thresholdPaceUnit: 'Unidade do ritmo',
      convertedFrom: 'Convertido de {pace}/{unit}',
      thresholdHint:
        'Informe seu ritmo de limiar de lactato (LT2) do relógio GPS, teste de lactato ou contrarrelógio de 30 minutos.',
      timeTrialToggle: 'Calcular pelo teste de 30 min',
      timeTrialLabel: 'Distância percorrida em 30 minutos',
      timeTrialHint: '30 min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Use um resultado recente. Os 5 ou 10 km costumam fornecer os ritmos mais precisos.',
      hours: 'Volume semanal',
      volumeModeLabel: 'Unidade de volume semanal',
      volumeHours: 'Horas',
      kmPerWeek: 'km/semana',
      milesPerWeek: 'mi/semana',
      tiersRange: 'Faixas de 3,5–12 h/semana',
      hoursHint: 'Plano mais próximo:',
      doubleLabel: 'Limiar duplo',
      minutes: 'Minutos',
      hoursLimit: 'Limiar simples. O tempo extra vai para os treinos leves.',
      doubleHint:
        'Repetições longas de manhã e curtas à tarde. Dois treinos leves nos dias intermediários. O plano de maratona é separado.',
      submit: 'Gerar plano',
      updatePlan: 'Atualizar plano',
      cancel: 'Cancelar',
      marathonDateLabel: 'Data da maratona (opcional)',
      marathonDateHint: 'Gera uma preparação de 15 semanas.',
      marathonLeadTime: (weeks: number) =>
        `Preparação reduzida: ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} até a prova.`,
    },
    es: {
      inputModeLabel: 'Modo de entrada de estado de forma',
      modeRace: 'Resultado de carrera',
      modeThreshold: 'Ritmo de umbral',
      raceDistance: 'Distancia de carrera',
      raceTime: 'Marca reciente',
      customDistance: 'Distancia personalizada',
      customDistanceUnit: 'Unidad de distancia personalizada',
      thresholdPace: 'Ritmo de umbral (LT2)',
      thresholdPaceUnit: 'Unidad del ritmo',
      convertedFrom: 'Convertido desde {pace}/{unit}',
      thresholdHint:
        'Introduce tu ritmo de umbral de lactato (LT2) desde tu reloj GPS, test de lactato o test de 30 minutos.',
      timeTrialToggle: 'Calcular desde un test de 30 min',
      timeTrialLabel: 'Distancia recorrida en 30 minutos',
      timeTrialHint: '30 min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Usa una carrera reciente. 5K o 10K suelen dar ritmos más precisos.',
      hours: 'Volumen semanal',
      volumeModeLabel: 'Unidad de volumen semanal',
      volumeHours: 'Horas',
      kmPerWeek: 'km/semana',
      milesPerWeek: 'mi/semana',
      tiersRange: 'Niveles de 3,5–12 h/semana',
      hoursHint: 'Plan más cercano:',
      doubleLabel: 'Doble umbral',
      minutes: 'Minutos',
      hoursLimit:
        'Umbral simple. El tiempo extra se suma a los rodajes suaves.',
      doubleHint:
        'Series largas por la mañana y cortas por la tarde. Dos rodajes suaves entre días de umbral. El plan de maratón es independiente.',
      submit: 'Generar plan',
      updatePlan: 'Actualizar plan',
      cancel: 'Cancelar',
      marathonDateLabel: 'Fecha del maratón (opcional)',
      marathonDateHint: 'Genera un plan de 15 semanas.',
      marathonLeadTime: (weeks: number) =>
        `Plan abreviado de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} que termina el día de la carrera.`,
    },
    ko: {
      inputModeLabel: '체력 입력 방식',
      modeRace: '레이스 기록',
      modeThreshold: '역치 페이스',
      raceDistance: '레이스 거리',
      raceTime: '최근 레이스 기록',
      customDistance: '사용자 지정 거리',
      customDistanceUnit: '사용자 지정 거리 단위',
      thresholdPace: '역치 페이스 (LT2)',
      thresholdPaceUnit: '페이스 단위',
      convertedFrom: '{pace}/{unit}에서 변환됨',
      thresholdHint:
        'GPS 워치, 젖산 테스트 또는 30분 타임트라이얼로 측정한 젖산 역치(LT2) 페이스를 입력하세요.',
      timeTrialToggle: '30분 타임트라이얼로 계산',
      timeTrialLabel: '30분 동안 달린 거리',
      timeTrialHint: '30분 ÷ {distance} {unit} = {pace}/{unit}',
      hint: '최근 레이스 기록을 사용하세요. 5K 또는 10K가 가장 정확한 페이스를 제공합니다.',
      hours: '주간 훈련량',
      volumeModeLabel: '주간 훈련량 단위',
      volumeHours: '시간',
      kmPerWeek: 'km/주',
      milesPerWeek: 'mi/주',
      tiersRange: '3.5–12 시간/주 단계',
      hoursHint: '가장 가까운 플랜:',
      doubleLabel: '더블 역치',
      minutes: '분',
      hoursLimit:
        '싱글 역치 훈련입니다. 추가 시간은 가벼운 달리기에 배분합니다.',
      doubleHint:
        '오전에는 긴 반복주, 오후에는 짧은 반복주를 합니다. 그 사이에는 가볍게 두 번 달립니다. 마라톤 계획은 별도입니다.',
      submit: '플랜 생성',
      updatePlan: '플랜 업데이트',
      cancel: '취소',
      marathonDateLabel: '마라톤 날짜(선택)',
      marathonDateHint: '15주 빌드업 플랜을 생성합니다.',
      marathonLeadTime: (weeks: number) =>
        `대회 당일까지 ${weeks}주 단축 훈련 계획입니다.`,
    },
    de: {
      inputModeLabel: 'Eingabemodus für Leistungsstand',
      modeRace: 'Wettkampfergebnis',
      modeThreshold: 'Schwellenpace',
      raceDistance: 'Renndistanz',
      raceTime: 'Aktuelle Rennzeit',
      customDistance: 'Eigene Distanz',
      customDistanceUnit: 'Einheit der eigenen Distanz',
      thresholdPace: 'Schwellenpace (LT2)',
      thresholdPaceUnit: 'Pace-Einheit',
      convertedFrom: 'Umgerechnet von {pace}/{unit}',
      thresholdHint:
        'Gib deine Laktatschwellen-Pace (LT2) aus GPS-Uhr, Laktattest oder einem 30-Minuten-Zeitfahren ein.',
      timeTrialToggle: 'Aus 30-Min-Zeitfahren berechnen',
      timeTrialLabel: 'In 30 Minuten gelaufene Distanz',
      timeTrialHint: '30 Min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Nutze ein aktuelles Rennen. 5K oder 10K geben meist die genauesten Paces.',
      hours: 'Wochenumfang',
      volumeModeLabel: 'Einheit für Wochenumfang',
      volumeHours: 'Stunden',
      kmPerWeek: 'km/Woche',
      milesPerWeek: 'mi/Woche',
      tiersRange: '3,5–12 h/Woche Stufen',
      hoursHint: 'Nächster Plan:',
      doubleLabel: 'Doppeltes Schwellentraining',
      minutes: 'Minuten',
      hoursLimit:
        'Eine Schwelleneinheit pro Trainingstag. Die zusätzliche Zeit entfällt auf lockere Läufe.',
      doubleHint:
        'Morgens lange, nachmittags kurze Intervalle. Dazwischen zwei lockere Läufe. Der Marathonplan bleibt separat.',
      submit: 'Plan generieren',
      updatePlan: 'Plan aktualisieren',
      cancel: 'Abbrechen',
      marathonDateLabel: 'Marathon-Datum (optional)',
      marathonDateHint: 'Erstellt einen 15-Wochen-Aufbauplan.',
      marathonLeadTime: (weeks: number) =>
        `Verkürzter Plan über ${weeks} ${weeks === 1 ? 'Woche' : 'Wochen'} bis zum Wettkampf.`,
    },
    fr: {
      inputModeLabel: 'Mode de saisie de forme',
      modeRace: 'Résultat de course',
      modeThreshold: 'Allure au seuil',
      raceDistance: 'Distance de course',
      raceTime: 'Temps de course récent',
      customDistance: 'Distance personnalisée',
      customDistanceUnit: 'Unité de distance personnalisée',
      thresholdPace: 'Allure au seuil (LT2)',
      thresholdPaceUnit: "Unité d'allure",
      convertedFrom: 'Converti depuis {pace}/{unit}',
      thresholdHint:
        "Saisis ton allure au seuil lactique (LT2) issue de ta montre GPS, d'un test lactique ou d'un contre-la-montre de 30 minutes.",
      timeTrialToggle: 'Calculer depuis un test de 30 min',
      timeTrialLabel: 'Distance parcourue en 30 minutes',
      timeTrialHint: '30 min ÷ {distance} {unit} = {pace}/{unit}',
      hint: 'Utilise une course récente. Le 5K ou 10K donne souvent les allures les plus précises.',
      hours: 'Volume hebdomadaire',
      volumeModeLabel: 'Unité du volume hebdomadaire',
      volumeHours: 'Heures',
      kmPerWeek: 'km/semaine',
      milesPerWeek: 'mi/semaine',
      tiersRange: 'Paliers 3,5–12 h/semaine',
      hoursHint: 'Plan le plus proche :',
      doubleLabel: 'Double seuil',
      minutes: 'Minutes',
      hoursLimit:
        'Seuil simple. Le temps supplémentaire est réparti entre les footings.',
      doubleHint:
        "Intervalles longs le matin et courts l'après-midi. Deux footings entre les jours de seuil. Le plan marathon reste indépendant.",
      submit: 'Générer le plan',
      updatePlan: 'Mettre à jour',
      cancel: 'Annuler',
      marathonDateLabel: 'Date du marathon (optionnel)',
      marathonDateHint: 'Génère un plan de 15 semaines.',
      marathonLeadTime: (weeks: number) =>
        `Plan raccourci de ${weeks} ${weeks === 1 ? 'semaine' : 'semaines'} jusqu'à la course.`,
    },
  }[locale];

  const thresholdUnitLabel = thresholdPaceUnit === 'mile' ? 'mi' : 'km';

  const handleDisplayUnitChange = (nextUnit: Unit) => {
    if (nextUnit === unit) return;
    const isSample = computeLivePreview(
      validHours
        ? baseInput
        : {
            ...baseInput,
            weeklyHours: 6,
            raceTime: undefined,
            thresholdPace: undefined,
          },
    ).isSample;
    setUnit(nextUnit);
    if (
      volumeMode === 'distance' &&
      Number.isFinite(weeklyDistance) &&
      weeklyDistance > 0
    ) {
      const converted =
        nextUnit === 'mile'
          ? weeklyDistance / KM_PER_MILE
          : weeklyDistance * KM_PER_MILE;
      setWeeklyDistanceRaw(String(Math.round(converted)));
    }
    if (!thresholdPace) setThresholdPaceUnit(nextUnit);
    trackEvent('live_preview_unit_toggle', {
      locale,
      unit: nextUnit,
      isSample,
      seoPage,
    });
  };

  return (
    <div
      className={compact ? 'tf tf--compact' : title ? 'tf tf-workbench' : 'tf'}
    >
      <form
        className={title ? 'tf-form-card' : undefined}
        onSubmit={handleSubmit}
        onFocusCapture={trackFormStart}
        noValidate
      >
        {title && <h2 className="tf-card-title">{title}</h2>}
        <div
          className="tf-mode-toggle"
          role="group"
          aria-label={T.inputModeLabel}
        >
          {(
            [
              { value: 'race', label: T.modeRace },
              { value: 'threshold', label: T.modeThreshold },
            ] as const
          ).map((mode) => (
            <button
              key={mode.value}
              type="button"
              aria-pressed={inputMode === mode.value}
              className={`tf-mode-btn${inputMode === mode.value ? ' is-active' : ''}`}
              onClick={() => {
                setInputMode(mode.value);
                setConversionNote('');
                clearFieldError('raceTime', 'customDistance', 'thresholdPace');
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {inputMode === 'race' ? (
          <>
            <div className="tf-row">
              <div className="form-group">
                <label className="form-label" htmlFor={raceDistanceId}>
                  {T.raceDistance}
                </label>
                <select
                  id={raceDistanceId}
                  className="form-select"
                  value={raceDistance}
                  onChange={(e) => {
                    setRaceDistance(e.target.value as RaceDistance);
                    clearFieldError('raceTime', 'customDistance');
                  }}
                >
                  {RACE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.labels[locale]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor={raceTimeId}>
                  {T.raceTime}
                </label>
                <input
                  ref={raceTimeRef}
                  id={raceTimeId}
                  type="text"
                  inputMode="numeric"
                  className={`form-input${raceTimeError ? ' is-invalid' : ''}`}
                  placeholder={raceTimePlaceholder}
                  aria-invalid={raceTimeError ? 'true' : undefined}
                  aria-describedby={raceTimeError ? raceTimeErrorId : undefined}
                  value={raceTime}
                  onChange={(e) => {
                    clearFieldError('raceTime');
                    setRaceTime(formatTimeInput(e.target.value, true));
                  }}
                />
                {raceTimeError && (
                  <p id={raceTimeErrorId} className="form-error" role="alert">
                    {raceTimeError}
                  </p>
                )}
              </div>
            </div>
            {raceDistance === 'custom' && (
              <div className="form-group tf-custom-distance">
                <label className="form-label" htmlFor={customDistanceId}>
                  {T.customDistance}
                </label>
                <div className="tf-hours-input-wrap">
                  <input
                    ref={customDistanceRef}
                    id={customDistanceId}
                    type="number"
                    inputMode="decimal"
                    className={`form-input tf-hours-input${
                      customDistanceError ? ' is-invalid' : ''
                    }`}
                    min={customDistanceMin}
                    max={customDistanceMax}
                    step={0.1}
                    aria-invalid={customDistanceError ? 'true' : undefined}
                    aria-describedby={
                      customDistanceError ? customDistanceErrorId : undefined
                    }
                    value={customDistanceRaw}
                    onChange={(e) => {
                      clearFieldError('customDistance', 'raceTime');
                      setCustomDistanceRaw(e.target.value);
                    }}
                    placeholder="15"
                  />
                  <span className="tf-hours-unit">
                    {customDistanceUnit === 'mile' ? 'mi' : 'km'}
                  </span>
                </div>
                {customDistanceError && (
                  <p
                    id={customDistanceErrorId}
                    className="form-error"
                    role="alert"
                  >
                    {customDistanceError}
                  </p>
                )}
                <div
                  className="unit-toggle tf-custom-unit"
                  role="group"
                  aria-label={T.customDistanceUnit}
                >
                  {(['km', 'mile'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={customDistanceUnit === u}
                      className={`unit-toggle-btn ${
                        customDistanceUnit === u ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        clearFieldError('customDistance', 'raceTime');
                        setCustomDistanceUnit(u);
                      }}
                    >
                      {u === 'km' ? 'km' : 'mi'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!compact && <p className="form-hint">{T.hint}</p>}
          </>
        ) : (
          <>
            <div className="tf-row">
              <div className="form-group">
                <label className="form-label" htmlFor={thresholdPaceId}>
                  {T.thresholdPace}
                </label>
                <div className="tf-hours-input-wrap">
                  <input
                    ref={thresholdPaceRef}
                    id={thresholdPaceId}
                    type="text"
                    inputMode="numeric"
                    className={`form-input tf-hours-input${
                      thresholdPaceError ? ' is-invalid' : ''
                    }`}
                    placeholder={thresholdPaceUnit === 'mile' ? '6:50' : '4:15'}
                    aria-invalid={thresholdPaceError ? 'true' : undefined}
                    aria-describedby={
                      thresholdPaceError ? thresholdPaceErrorId : undefined
                    }
                    value={thresholdPace}
                    onChange={(e) => {
                      setConversionNote('');
                      clearFieldError('thresholdPace');
                      setThresholdPace(formatTimeInput(e.target.value, false));
                    }}
                  />
                  <span className="tf-hours-unit">/{thresholdUnitLabel}</span>
                </div>
                {thresholdPaceError && (
                  <p
                    id={thresholdPaceErrorId}
                    className="form-error"
                    role="alert"
                  >
                    {thresholdPaceError}
                  </p>
                )}
                {!thresholdPaceError && conversionNote && (
                  <p
                    className="form-hint tf-conversion-note"
                    aria-live="polite"
                  >
                    {conversionNote}
                  </p>
                )}
              </div>
              <div className="form-group">
                <span className="form-label" id={thresholdUnitLabelId}>
                  {T.thresholdPaceUnit}
                </span>
                <div
                  className="unit-toggle"
                  role="group"
                  aria-labelledby={thresholdUnitLabelId}
                >
                  {(['km', 'mile'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={thresholdPaceUnit === u}
                      className={`unit-toggle-btn ${
                        thresholdPaceUnit === u ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        if (thresholdPaceUnit !== u) {
                          const converted = convertThresholdInputsOnUnitChange({
                            thresholdPace,
                            timeTrialDistanceRaw,
                            fromUnit: thresholdPaceUnit,
                            toUnit: u,
                          });
                          setThresholdPaceUnit(u);
                          setThresholdPace(converted.thresholdPace);
                          setTimeTrialDistanceRaw(
                            converted.timeTrialDistanceRaw,
                          );
                          setConversionNote(
                            converted.convertedFrom
                              ? T.convertedFrom
                                  .replace(
                                    '{pace}',
                                    converted.convertedFrom.pace,
                                  )
                                  .replace(
                                    '{unit}',
                                    converted.convertedFrom.unit === 'mile'
                                      ? 'mi'
                                      : 'km',
                                  )
                              : '',
                          );
                          clearFieldError('thresholdPace');
                        }
                      }}
                    >
                      {u === 'km' ? 'km' : 'mi'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="tf-tt-wrap">
              <button
                type="button"
                className="tf-tt-toggle"
                aria-expanded={showTimeTrial}
                aria-controls={timeTrialPanelId}
                onClick={() => setShowTimeTrial((prev) => !prev)}
              >
                <span className="tf-tt-chevron" aria-hidden="true">
                  {showTimeTrial ? '▾' : '▸'}
                </span>
                {T.timeTrialToggle}
              </button>

              {showTimeTrial && (
                <div id={timeTrialPanelId} className="tf-tt-panel">
                  <div className="form-group">
                    <label className="form-label" htmlFor={timeTrialDistanceId}>
                      {T.timeTrialLabel}
                    </label>
                    <div className="tf-hours-input-wrap">
                      <input
                        id={timeTrialDistanceId}
                        type="number"
                        inputMode="decimal"
                        className="form-input tf-hours-input"
                        min={0.1}
                        step={0.01}
                        placeholder={
                          thresholdPaceUnit === 'mile' ? '4.39' : '7.06'
                        }
                        value={timeTrialDistanceRaw}
                        onChange={(e) =>
                          handleTimeTrialDistanceChange(e.target.value)
                        }
                      />
                      <span className="tf-hours-unit">
                        {thresholdUnitLabel}
                      </span>
                    </div>
                    {computedTimeTrialPace && (
                      <p className="form-hint tf-tt-result" aria-live="polite">
                        {T.timeTrialHint
                          .replace('{distance}', timeTrialDistanceRaw.trim())
                          .replaceAll('{unit}', thresholdUnitLabel)
                          .replace('{pace}', computedTimeTrialPace)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
            {!compact && <p className="form-hint">{T.thresholdHint}</p>}
          </>
        )}

        <div className="tf-row">
          {/* Weekly Volume (Hours or Distance) */}
          <div className="form-group">
            <div className="tf-volume-header">
              <label className="form-label" htmlFor={hoursId}>
                {T.hours}
              </label>
              <div
                className="tf-volume-toggle"
                role="group"
                aria-label={T.volumeModeLabel}
              >
                <button
                  type="button"
                  aria-pressed={volumeMode === 'hours'}
                  className={`tf-volume-toggle-btn${
                    volumeMode === 'hours' ? ' is-active' : ''
                  }`}
                  onClick={() => handleVolumeModeChange('hours')}
                >
                  {T.volumeHours}
                </button>
                <button
                  type="button"
                  aria-pressed={volumeMode === 'distance'}
                  className={`tf-volume-toggle-btn${
                    volumeMode === 'distance' ? ' is-active' : ''
                  }`}
                  onClick={() => handleVolumeModeChange('distance')}
                >
                  {unit === 'mile' ? 'mi' : 'km'}
                </button>
              </div>
            </div>
            {volumeMode === 'distance' ? (
              <div className="tf-hours-input-wrap">
                <input
                  ref={hoursRef}
                  aria-invalid={hoursError ? 'true' : undefined}
                  aria-describedby={hoursError ? hoursErrorId : undefined}
                  id={hoursId}
                  type="number"
                  inputMode="decimal"
                  className={`form-input tf-hours-input${hoursError ? ' is-invalid' : ''}`}
                  min={distanceBounds.min}
                  max={distanceBounds.max}
                  step={1}
                  value={weeklyDistanceRaw}
                  onChange={(e) => {
                    clearFieldError('weeklyHours');
                    setWeeklyDistanceRaw(e.target.value);
                  }}
                  placeholder={unit === 'mile' ? '40' : '65'}
                />
                <span className="tf-hours-unit">
                  {unit === 'mile' ? T.milesPerWeek : T.kmPerWeek}
                </span>
              </div>
            ) : (
              <div className="tf-budget">
                <div className="tf-hours-input-wrap">
                  <input
                    ref={hoursRef}
                    aria-invalid={hoursError ? 'true' : undefined}
                    aria-describedby={
                      hoursError
                        ? `${hoursLimitId} ${hoursErrorId}`
                        : hoursLimitId
                    }
                    id={hoursId}
                    type="number"
                    className={`form-input tf-hours-input${hoursError ? ' is-invalid' : ''}`}
                    min={Math.floor(MIN_PLAN_HOURS)}
                    max={MAX_DOUBLE_HOURS}
                    step={1}
                    value={hoursRaw}
                    onChange={(e) => {
                      clearFieldError('weeklyHours');
                      setHoursRaw(e.target.value);
                    }}
                    placeholder="6"
                  />
                  <span className="tf-hours-unit">h</span>
                </div>
                <div className="tf-hours-input-wrap">
                  <input
                    type="number"
                    className="form-input tf-hours-input"
                    min={0}
                    max={59}
                    step={1}
                    aria-label={T.minutes}
                    aria-describedby={hoursError ? hoursErrorId : hoursLimitId}
                    aria-invalid={hoursError ? 'true' : undefined}
                    value={minutesRaw}
                    onChange={(event) => {
                      clearFieldError('weeklyHours');
                      setMinutesRaw(event.target.value);
                    }}
                  />
                  <span className="tf-hours-unit">min</span>
                </div>
              </div>
            )}
            <div>
              {effectiveHours >= 9 && (
                <label className="tf-double">
                  <input
                    type="checkbox"
                    checked={useDoubles}
                    onChange={(event) => setUseDoubles(event.target.checked)}
                    aria-describedby={hoursLimitId}
                  />
                  {T.doubleLabel}
                </label>
              )}
              <p className="form-hint tf-hours-hint" id={hoursLimitId}>
                {validHours &&
                  effectiveHours >= 9 &&
                  !doubleThreshold &&
                  T.hoursLimit}{' '}
                {doubleThreshold &&
                  (effectiveHours > MAX_PLAN_HOURS
                    ? t('plan.advancedWarning')
                    : T.doubleHint)}
                {validHours &&
                  effectiveHours >= 9 &&
                  effectiveHours <= MAX_PLAN_HOURS &&
                  !doubleThreshold && (
                    <span className="tf-advanced-range">
                      {t('plan.chooseDoubles')}
                    </span>
                  )}
              </p>
              {doubleThreshold && (initialValues?.runDays ?? 7) >= 6 && (
                <>
                  <label className="tf-double">
                    <input
                      type="checkbox"
                      checked={useX}
                      onChange={(event) => setUseX(event.target.checked)}
                      aria-describedby={xHintId}
                    />
                    {t('plan.xSession')}
                  </label>
                  <p className="form-hint tf-hours-hint" id={xHintId}>
                    {t('plan.xHint')}
                  </p>
                </>
              )}
              {hoursError ? (
                <p className="form-error" id={hoursErrorId} role="alert">
                  {hoursError}
                </p>
              ) : (
                <p className="form-hint tf-hours-hint">
                  {(volumeMode === 'distance' ||
                    (effectiveHours < 9 && !matchedPlan.extraEasyMinutes)) &&
                    T.hoursHint}{' '}
                  <strong>
                    {formatWeeklyPlanLabel(hintPlan.label, locale)} (
                    {hintEstimatedDistance})
                  </strong>
                  {volumeMode === 'distance' ||
                  (effectiveHours < 9 && !matchedPlan.extraEasyMinutes)
                    ? ` · ${T.tiersRange}`
                    : ''}
                </p>
              )}
            </div>
          </div>

          {/* Marathon date */}
          <div className="form-group">
            <label className="form-label" htmlFor={marathonDateId}>
              {T.marathonDateLabel}
            </label>
            <input
              ref={marathonDateRef}
              id={marathonDateId}
              type="date"
              className={`form-input tf-date-input${
                marathonDateError ? ' is-invalid' : ''
              }`}
              min={todayISO}
              aria-invalid={marathonDateError ? 'true' : undefined}
              aria-describedby={
                marathonDateError ? marathonDateErrorId : undefined
              }
              value={marathonDate}
              onChange={(e) => {
                clearFieldError('marathonDate');
                setMarathonDate(e.target.value);
              }}
            />
            {marathonDateError && (
              <p id={marathonDateErrorId} className="form-error" role="alert">
                {marathonDateError}
              </p>
            )}
            {!marathonDateError && (
              <p className="form-hint tf-hours-hint">
                {marathonWeeks && marathonWeeks < 15
                  ? T.marathonLeadTime(marathonWeeks)
                  : T.marathonDateHint}
              </p>
            )}{' '}
          </div>
        </div>
        <div className="tf-pace-model">
          <PaceModelField
            locale={locale}
            value={paceModel}
            doubleThreshold={doubleThreshold}
            onChange={(nextModel) => {
              paceModelTouchedRef.current = true;
              setPaceModel(nextModel);
            }}
          />
        </div>
        <div className="tf-actions">
          {onCancel && (
            <button
              className="btn btn-secondary"
              type="button"
              onClick={onCancel}
            >
              {T.cancel}
            </button>
          )}
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={submitting}
          >
            {submitting ? '...' : onSubmitPlan ? T.updatePlan : T.submit}
          </button>
        </div>
      </form>

      {!compact && (
        <LivePreview
          locale={locale}
          input={baseInput}
          validHours={validHours}
          onSubTModeChange={setSubTMode}
          onUnitChange={handleDisplayUnitChange}
          seoPage={seoPage}
          submitting={submitting}
          onOpenFullPlan={submitForm}
          distanceLabel={
            raceDistance === 'custom'
              ? customDistance +
                ' ' +
                (customDistanceUnit === 'mile' ? 'mi' : 'km')
              : (RACE_OPTIONS.find((option) => option.value === raceDistance)
                  ?.labels[locale] ?? '')
          }
        />
      )}
    </div>
  );
}
