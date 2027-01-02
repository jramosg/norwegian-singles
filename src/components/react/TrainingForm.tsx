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
} from '../../types';
import {
  convertDistanceString,
  convertPaceString,
  formatPace,
  formatTimeInput,
} from '../../lib/paces';
import { createPlan, resolvePaceModel } from '../../lib/plan-generator';
import {
  getLocalTodayISO,
  PlanValidationError,
} from '../../lib/race-validation';
import {
  focusFirstInvalidField,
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
  MAX_DOUBLE_HOURS,
  PLAN_HOURS,
  buildAdaptedWeeklyPlan,
  getPlanByHours,
} from '../../lib/training-plans';
import { computeLivePreview } from '../../lib/live-preview';
import { trackEvent } from '../../lib/analytics';
import { resolveInitialFormValues } from '../../lib/form-defaults';
import {
  formatMarathonLeadTime,
  formatTrainingFormError,
  formatWeeklyPlanLabelWithUnit,
  type TrainingFormCopy,
} from '../../i18n/island-copy-client';
import PaceModelField from './PaceModelField';

interface Props {
  title?: string;
  locale: Locale;
  copy: TrainingFormCopy;
  initialValues?: Partial<UserInput>;
  onSubmitPlan?: (plan: SavedPlan) => void;
  onCancel?: () => void;
  compact?: boolean;
}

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
  copy,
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
  const [useDoubles, setUseDoubles] = useState(
    initialValues?.doubleThreshold ?? false,
  );
  const validHours = isValidWeeklyHours(weeklyHours, useDoubles);
  const doubleThreshold = validHours && weeklyHours >= 9 && useDoubles;
  const prevDoubleThresholdRef = useRef(doubleThreshold);
  useEffect(() => {
    if (prevDoubleThresholdRef.current === doubleThreshold) return;
    prevDoubleThresholdRef.current = doubleThreshold;
    if (!paceModelTouchedRef.current) {
      setPaceModel(doubleThreshold ? 'bakken' : 'nsm');
    }
  }, [doubleThreshold]);
  const [useX, setUseX] = useState(initialValues?.xSession ?? false);
  const xSession =
    doubleThreshold && useX && (initialValues?.runDays ?? 7) >= 6;
  const xHintId = useId();
  const isExactPreset = PLAN_HOURS.some(
    (h) => Math.abs(h - weeklyHours) < 1e-6,
  );
  const matchedPlan =
    validHours && (!isExactPreset || doubleThreshold)
      ? buildAdaptedWeeklyPlan(weeklyHours, { doubleThreshold })
      : getPlanByHours(weeklyHours);
  const customDistance = parseFloat(customDistanceRaw);
  const customDistanceMin = minCustomDistanceForUnit(customDistanceUnit);
  const customDistanceMax = maxCustomDistanceForUnit(customDistanceUnit);

  const seoPage = useMemo(
    () =>
      typeof document === 'undefined'
        ? ''
        : document.documentElement.dataset.seoPage || window.location.pathname,
    [],
  );

  const baseInput = useMemo<UserInput>(
    () =>
      inputMode === 'threshold'
        ? {
            inputMode: 'threshold',
            thresholdPace: thresholdPace || undefined,
            thresholdPaceUnit,
            weeklyHours: matchedPlan.hours,
            ...(doubleThreshold ? { doubleThreshold: true } : {}),
            ...(xSession ? { xSession: true } : {}),
            unit,
            marathonDate: marathonDate || undefined,
            marathonWeeks,
            ...(doubleThreshold
              ? paceModel === 'nsm'
                ? { paceModel: 'nsm' as const }
                : { paceModel: 'bakken' as const }
              : paceModel === 'bakken'
                ? { paceModel: 'bakken' as const }
                : {}),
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
                ? customDistance *
                  (customDistanceUnit === 'mile' ? 1.609344 : 1)
                : undefined,
            weeklyHours: matchedPlan.hours,
            ...(doubleThreshold ? { doubleThreshold: true } : {}),
            ...(xSession ? { xSession: true } : {}),
            unit,
            marathonDate: marathonDate || undefined,
            marathonWeeks,
            ...(doubleThreshold
              ? paceModel === 'nsm'
                ? { paceModel: 'nsm' as const }
                : { paceModel: 'bakken' as const }
              : paceModel === 'bakken'
                ? { paceModel: 'bakken' as const }
                : {}),
            ...(subTMode === 'distance' ? { subTMode } : {}),
          },
    [
      customDistance,
      customDistanceUnit,
      inputMode,
      marathonDate,
      marathonWeeks,
      matchedPlan.hours,
      doubleThreshold,
      xSession,
      paceModel,
      raceDistance,
      raceTime,
      subTMode,
      thresholdPace,
      thresholdPaceUnit,
      unit,
    ],
  );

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
    ? formatTrainingFormError(fieldErrors.raceTime, copy.errors, {
        distance: raceDistance,
        distanceLabel: copy.raceOptions.find(
          (option) => option.value === raceDistance,
        )?.label,
      })
    : '';
  const customDistanceError = fieldErrors.customDistance
    ? formatTrainingFormError(fieldErrors.customDistance, copy.errors)
    : '';
  const thresholdPaceError = fieldErrors.thresholdPace
    ? formatTrainingFormError(fieldErrors.thresholdPace, copy.errors, {
        unit: thresholdPaceUnit,
      })
    : '';
  const hoursError = validHours
    ? ''
    : weeklyHours > MAX_DOUBLE_HOURS
      ? copy.advancedLimit
      : weeklyHours > MAX_PLAN_HOURS
        ? copy.chooseDoubles
        : formatTrainingFormError('INVALID_WEEKLY_HOURS', copy.errors);
  const marathonDateError = fieldErrors.marathonDate
    ? formatTrainingFormError(fieldErrors.marathonDate, copy.errors)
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

  const T = copy.labels;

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
                  {copy.raceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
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
          {/* Weekly Hours */}
          <div className="form-group">
            <label className="form-label" htmlFor={hoursId}>
              {T.hours}
            </label>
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
            <div>
              {weeklyHours >= 9 && (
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
                  weeklyHours >= 9 &&
                  !doubleThreshold &&
                  T.hoursLimit}{' '}
                {doubleThreshold &&
                  (weeklyHours > MAX_PLAN_HOURS
                    ? copy.advancedWarning
                    : T.doubleHint)}
                {validHours &&
                  weeklyHours >= 9 &&
                  weeklyHours <= MAX_PLAN_HOURS &&
                  !doubleThreshold && (
                    <span className="tf-advanced-range">
                      {copy.chooseDoubles}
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
                    {copy.xSession}
                  </label>
                  <p className="form-hint tf-hours-hint" id={xHintId}>
                    {copy.xHint}
                  </p>
                </>
              )}
              {hoursError ? (
                <p className="form-error" id={hoursErrorId} role="alert">
                  {hoursError}
                </p>
              ) : (
                <p className="form-hint tf-hours-hint">
                  {weeklyHours < 9 &&
                    !matchedPlan.extraEasyMinutes &&
                    T.hoursHint}{' '}
                  <strong>
                    {formatWeeklyPlanLabelWithUnit(
                      compact && initialValues?.runDays
                        ? buildAdaptedWeeklyPlan(weeklyHours, {
                            ...initialValues,
                            doubleThreshold,
                          }).label
                        : matchedPlan.label,
                      locale,
                      copy.hoursPerWeek,
                    )}
                  </strong>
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
                  ? formatMarathonLeadTime(
                      T.marathonLeadTimeOne,
                      T.marathonLeadTimeOther,
                      marathonWeeks,
                    )
                  : T.marathonDateHint}
              </p>
            )}{' '}
          </div>
        </div>
        <div className="tf-pace-model">
          <PaceModelField
            copy={copy.paceModel}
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

      {!compact && copy.livePreview && (
        <LivePreview
          locale={locale}
          copy={copy.livePreview}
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
              : (copy.raceOptions.find(
                  (option) => option.value === raceDistance,
                )?.label ?? '')
          }
        />
      )}
    </div>
  );
}
