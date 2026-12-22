/**
 * TrainingForm — React island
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
  type TaperTargetRace,
  type SavedPlan,
  type UserInput,
  type Locale,
  type RaceDistance,
  type Unit,
} from '../../types';
import { formatTimeInput } from '../../lib/paces';
import { createPlan } from '../../lib/plan-generator';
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
  buildAdaptedWeeklyPlan,
  getPlanByHours,
} from '../../lib/training-plans';
import { computeLivePreview } from '../../lib/live-preview';
import { trackEvent } from '../../lib/analytics';
import { formatWeeklyPlanLabel, useTranslations } from '../../i18n/ui';
import { resolveInitialFormValues } from '../../lib/form-defaults';
import { getTrainingFormErrorMessage } from '../../i18n/training-form-errors';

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

const TARGET_RACE_OPTIONS: ReadonlyArray<{
  value: TaperTargetRace;
  labels: Record<Locale, string>;
}> = [
  {
    value: '5k',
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
    value: '10k',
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
    value: 'half',
    labels: {
      en: 'Half Marathon',
      it: 'Mezza maratona',
      'pt-BR': 'Meia maratona',
      es: 'Media Maratón',
      ko: '하프 마라톤',
      de: 'Halbmarathon',
      fr: 'Semi-marathon',
    },
  },
  {
    value: 'marathon',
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
];

function defaultTargetRaceFor(raceDistance: RaceDistance): TaperTargetRace {
  if (raceDistance === '10K') return '10k';
  if (raceDistance === '21K') return 'half';
  if (raceDistance === '42K') return 'marathon';
  return '5k';
}
export default function TrainingForm({
  locale,
  initialValues,
  onSubmitPlan,
  onCancel,
  title,
  compact = false,
}: Props) {
  const t = useTranslations(locale);
  const initial = resolveInitialFormValues(initialValues);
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
  const [weeklyHoursRaw, setWeeklyHoursRaw] = useState(initial.weeklyHoursRaw);
  const [localUnit, setUnit] = useState<'km' | 'mile'>(initial.unit);
  const unit = compact ? initial.unit : localUnit;
  const [targetRace, setTargetRace] = useState<TaperTargetRace | ''>(
    initial.targetRace,
  );
  const [targetRaceDate, setTargetRaceDate] = useState(initial.targetRaceDate);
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
  const marathonDateRef = useRef<HTMLInputElement>(null);
  const hoursRef = useRef<HTMLInputElement>(null);
  const hoursErrorId = useId();
  const hoursId = useId();
  const raceDistanceId = useId();
  const raceTimeId = useId();
  const raceTimeErrorId = useId();
  const customDistanceId = useId();
  const customDistanceErrorId = useId();
  const targetRaceLabelId = useId();
  const targetRaceDateId = useId();
  const marathonDateErrorId = useId();
  const unitLabelId = useId();
  // Earliest selectable target race date: today in the user's local calendar.
  const todayISO = getLocalTodayISO();
  const effectiveMarathonDate =
    targetRace === 'marathon' && targetRaceDate ? targetRaceDate : '';
  const marathonWeeks = effectiveMarathonDate
    ? effectiveMarathonDate === initialValues?.marathonDate
      ? (initialValues.marathonWeeks ?? 15)
      : getAvailableBuildWeeks(effectiveMarathonDate)
    : undefined;

  const weeklyHours = Number(weeklyHoursRaw);
  const validHours = isValidWeeklyHours(weeklyHours);
  const matchedPlan = getPlanByHours(weeklyHours);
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
    () => ({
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
      unit,
      targetRace: targetRace || undefined,
      targetRaceDate: targetRaceDate || undefined,
      marathonDate: effectiveMarathonDate || undefined,
      marathonWeeks,
    }),
    [
      customDistance,
      customDistanceUnit,
      effectiveMarathonDate,
      marathonWeeks,
      matchedPlan.hours,
      raceDistance,
      raceTime,
      targetRace,
      targetRaceDate,
      unit,
    ],
  );

  const trackFormStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackEvent('training_form_start', {
      locale,
      raceDistance,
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
  const hoursError = validHours
    ? ''
    : getTrainingFormErrorMessage('INVALID_WEEKLY_HOURS', locale);
  const marathonDateError = fieldErrors.marathonDate
    ? getTrainingFormErrorMessage(fieldErrors.marathonDate, locale)
    : '';

  const submitForm = () => {
    const { errors, firstInvalidField } = validateTrainingFormInput({
      raceDistance,
      raceTime,
      customDistanceRaw,
      customDistanceUnit,
      weeklyHoursRaw,
      marathonDate: targetRaceDate,
    });

    if (firstInvalidField) {
      setFieldErrors(errors);
      focusField(firstInvalidField);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const input: UserInput = baseInput;
      const plan = createPlan(input);
      if (!onSubmitPlan) savePlan(plan);
      trackEvent('training_plan_generate', {
        locale,
        raceDistance,
        weeklyHours: matchedPlan.hours,
        hasTargetRaceDate: Boolean(targetRaceDate),
        targetRace: targetRace || undefined,
        hasMarathonDate: Boolean(targetRace === 'marathon' && targetRaceDate),
        seoPage,
      });
      if (onSubmitPlan) {
        onSubmitPlan(plan);
        setSubmitting(false);
        return;
      }
      // Encode the input in the URL so the plan is shareable / bookmarkable.
      window.location.href = `/${locale}/plan?${encodePlanInput(input)}`;
    } catch (err) {
      const code =
        err instanceof PlanValidationError ? err.code : 'INVALID_RACE_TIME';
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
      raceDistance: 'Race distance',
      raceTime: 'Recent race time',
      customDistance: 'Custom distance',
      customDistanceUnit: 'Custom distance unit',
      hint: 'Use a recent race. 5K or 10K usually gives the most precise paces.',
      hours: 'Weekly training hours',
      hoursHint: 'Nearest plan:',
      unitLabel: 'Unit',
      submit: 'Generate plan',
      updatePlan: 'Update plan',
      cancel: 'Cancel',
      targetRaceLabel: 'Target race (optional)',
      targetRaceDateLabel: 'Target race date',
      targetRaceHint: 'Adds a countdown and calendar-dated taper week.',
      marathonDateHint: 'Generates a 15-week marathon build plan.',
      marathonLeadTime: (weeks: number) =>
        `Shortened build: ${weeks} ${weeks === 1 ? 'week' : 'weeks'}, ending on race day.`,
    },
    it: {
      raceDistance: 'Distanza di gara',
      raceTime: 'Tempo di gara recente',
      customDistance: 'Distanza personalizzata',
      customDistanceUnit: 'Unità della distanza personalizzata',
      hint: 'Usa un risultato recente. I 5 o 10 km di solito danno i ritmi più precisi.',
      hours: 'Ore di allenamento settimanali',
      hoursHint: 'Piano più vicino:',
      unitLabel: 'Unità',
      submit: 'Genera il piano',
      updatePlan: 'Aggiorna piano',
      cancel: 'Annulla',
      targetRaceLabel: 'Gara obiettivo (facoltativa)',
      targetRaceDateLabel: 'Data della gara obiettivo',
      targetRaceHint:
        'Aggiunge il conto alla rovescia e lo scarico con date sul calendario.',
      marathonDateHint:
        'Genera un programma di preparazione maratona di 15 settimane.',
      marathonLeadTime: (weeks: number) =>
        `Preparazione ridotta: ${weeks} ${weeks === 1 ? 'settimana' : 'settimane'} fino alla gara.`,
    },
    'pt-BR': {
      raceDistance: 'Distância da prova',
      raceTime: 'Tempo de prova recente',
      customDistance: 'Distância personalizada',
      customDistanceUnit: 'Unidade da distância personalizada',
      hint: 'Use um resultado recente. Os 5 ou 10 km costumam fornecer os ritmos mais precisos.',
      hours: 'Horas de treino por semana',
      hoursHint: 'Plano mais próximo:',
      unitLabel: 'Unidade',
      submit: 'Gerar plano',
      updatePlan: 'Atualizar plano',
      cancel: 'Cancelar',
      targetRaceLabel: 'Prova alvo (opcional)',
      targetRaceDateLabel: 'Data da prova alvo',
      targetRaceHint:
        'Adiciona contagem regressiva e semana de polimento com datas.',
      marathonDateHint: 'Gera uma preparação de maratona de 15 semanas.',
      marathonLeadTime: (weeks: number) =>
        `Preparação reduzida: ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} até a prova.`,
    },
    es: {
      raceDistance: 'Distancia de carrera',
      raceTime: 'Marca reciente',
      customDistance: 'Distancia personalizada',
      customDistanceUnit: 'Unidad de distancia personalizada',
      hint: 'Usa una carrera reciente. 5K o 10K suelen dar ritmos más precisos.',
      hours: 'Horas de entrenamiento / semana',
      hoursHint: 'Plan más cercano:',
      unitLabel: 'Unidad',
      submit: 'Generar plan',
      updatePlan: 'Actualizar plan',
      cancel: 'Cancelar',
      targetRaceLabel: 'Carrera objetivo (opcional)',
      targetRaceDateLabel: 'Fecha de la carrera objetivo',
      targetRaceHint:
        'Añade cuenta atrás y semana de tapering con fechas en calendario.',
      marathonDateHint: 'Genera un plan de maratón de 15 semanas.',
      marathonLeadTime: (weeks: number) =>
        `Plan abreviado de ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} que termina el día de la carrera.`,
    },
    ko: {
      raceDistance: '레이스 거리',
      raceTime: '최근 레이스 기록',
      customDistance: '사용자 지정 거리',
      customDistanceUnit: '사용자 지정 거리 단위',
      hint: '최근 레이스 기록을 사용하세요. 5K 또는 10K가 가장 정확한 페이스를 제공합니다.',
      hours: '주간 훈련 시간',
      hoursHint: '가장 가까운 플랜:',
      unitLabel: '단위',
      submit: '플랜 생성',
      updatePlan: '플랜 업데이트',
      cancel: '취소',
      targetRaceLabel: '목표 레이스 (선택)',
      targetRaceDateLabel: '목표 레이스 날짜',
      targetRaceHint: '카운트다운과 날짜별 테이퍼링 주간을 추가합니다.',
      marathonDateHint: '15주 마라톤 빌드업 플랜을 생성합니다.',
      marathonLeadTime: (weeks: number) =>
        `대회 당일까지 ${weeks}주 단축 훈련 계획입니다.`,
    },
    de: {
      raceDistance: 'Renndistanz',
      raceTime: 'Aktuelle Rennzeit',
      customDistance: 'Eigene Distanz',
      customDistanceUnit: 'Einheit der eigenen Distanz',
      hint: 'Nutze ein aktuelles Rennen. 5K oder 10K geben meist die genauesten Paces.',
      hours: 'Wöchentliche Trainingsstunden',
      hoursHint: 'Nächster Plan:',
      unitLabel: 'Einheit',
      submit: 'Plan generieren',
      updatePlan: 'Plan aktualisieren',
      cancel: 'Abbrechen',
      targetRaceLabel: 'Zielrennen (optional)',
      targetRaceDateLabel: 'Datum des Zielrennens',
      targetRaceHint: 'Fügt einen Countdown und datierte Taper-Wochen hinzu.',
      marathonDateHint: 'Erstellt einen 15-Wochen-Marathon-Aufbauplan.',
      marathonLeadTime: (weeks: number) =>
        `Verkürzter Plan über ${weeks} ${weeks === 1 ? 'Woche' : 'Wochen'} bis zum Wettkampf.`,
    },
    fr: {
      raceDistance: 'Distance de course',
      raceTime: 'Temps de course récent',
      customDistance: 'Distance personnalisée',
      customDistanceUnit: 'Unité de distance personnalisée',
      hint: 'Utilise une course récente. Le 5K ou 10K donne souvent les allures les plus précises.',
      hours: "Heures d'entraînement / semaine",
      hoursHint: 'Plan le plus proche :',
      unitLabel: 'Unité',
      submit: 'Générer le plan',
      updatePlan: 'Mettre à jour',
      cancel: 'Annuler',
      targetRaceLabel: 'Course objectif (optionnel)',
      targetRaceDateLabel: 'Date de la course objectif',
      targetRaceHint:
        "Ajoute un compte à rebours et une semaine d'affûtage datée.",
      marathonDateHint: 'Génère un plan marathon de 15 semaines.',
      marathonLeadTime: (weeks: number) =>
        `Plan raccourci de ${weeks} ${weeks === 1 ? 'semaine' : 'semaines'} jusqu’à la course.`,
    },
  }[locale];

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
              <p id={customDistanceErrorId} className="form-error" role="alert">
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

        <div className="tf-row">
          {/* Weekly Hours */}
          <div className="form-group">
            <label className="form-label" htmlFor={hoursId}>
              {T.hours}
            </label>
            <div className="tf-hours-input-wrap">
              <input
                ref={hoursRef}
                aria-invalid={hoursError ? 'true' : undefined}
                aria-describedby={hoursError ? hoursErrorId : undefined}
                id={hoursId}
                type="number"
                className={`form-input tf-hours-input${hoursError ? ' is-invalid' : ''}`}
                min={MIN_PLAN_HOURS}
                max={MAX_PLAN_HOURS}
                step={0.5}
                value={weeklyHoursRaw}
                onChange={(e) => {
                  clearFieldError('weeklyHours');
                  setWeeklyHoursRaw(e.target.value);
                }}
                placeholder="6"
              />
              <span className="tf-hours-unit">{t('plan.hoursPerWeek')}</span>
            </div>
            {hoursError ? (
              <p className="form-error" id={hoursErrorId} role="alert">
                {hoursError}
              </p>
            ) : (
              <p className="form-hint tf-hours-hint">
                {T.hoursHint}{' '}
                <strong>
                  {formatWeeklyPlanLabel(
                    compact && initialValues?.runDays
                      ? buildAdaptedWeeklyPlan(weeklyHours, initialValues).label
                      : matchedPlan.label,
                    locale,
                  )}
                </strong>
              </p>
            )}
          </div>

          {!compact && (
            /* Unit */
            <div className="form-group">
              <span className="form-label" id={unitLabelId}>
                {T.unitLabel}
              </span>
              <div
                className="unit-toggle"
                role="group"
                aria-labelledby={unitLabelId}
              >
                {(['km', 'mile'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={unit === u}
                    className={`unit-toggle-btn ${unit === u ? 'is-active' : ''}`}
                    onClick={() => {
                      if (u === unit) return;
                      const isSample = computeLivePreview(
                        validHours
                          ? baseInput
                          : {
                              ...baseInput,
                              weeklyHours: 6,
                              raceTime: undefined,
                            },
                      ).isSample;
                      setUnit(u);
                      trackEvent('live_preview_unit_toggle', {
                        locale,
                        unit: u,
                        isSample,
                        seoPage,
                      });
                    }}
                  >
                    {u === 'km' ? 'km' : 'mi'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Target race (optional) */}
        <div className="form-group tf-target-race-group">
          <span className="form-label" id={targetRaceLabelId}>
            {T.targetRaceLabel}
          </span>
          <div className="tf-target-race-controls">
            <div
              className="unit-toggle tf-target-race-pills"
              role="group"
              aria-labelledby={targetRaceLabelId}
            >
              {TARGET_RACE_OPTIONS.map((option) => {
                const active = targetRace === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    className={`unit-toggle-btn tf-target-race-btn ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      if (active && !targetRaceDate) {
                        setTargetRace('');
                      } else {
                        setTargetRace(option.value);
                      }
                    }}
                  >
                    {option.labels[locale]}
                  </button>
                );
              })}
            </div>
            <input
              ref={marathonDateRef}
              id={targetRaceDateId}
              type="date"
              aria-label={T.targetRaceDateLabel}
              className={`form-input tf-date-input${
                marathonDateError ? ' is-invalid' : ''
              }`}
              min={todayISO}
              aria-invalid={marathonDateError ? 'true' : undefined}
              aria-describedby={
                marathonDateError ? marathonDateErrorId : undefined
              }
              value={targetRaceDate}
              onChange={(e) => {
                clearFieldError('marathonDate');
                const nextDate = e.target.value;
                setTargetRaceDate(nextDate);
                if (nextDate && !targetRace) {
                  setTargetRace(defaultTargetRaceFor(raceDistance));
                }
              }}
            />
          </div>
          {marathonDateError && (
            <p id={marathonDateErrorId} className="form-error" role="alert">
              {marathonDateError}
            </p>
          )}
          {!marathonDateError && (
            <p className="form-hint tf-hours-hint">
              {targetRace === 'marathon'
                ? marathonWeeks && marathonWeeks < 15
                  ? T.marathonLeadTime(marathonWeeks)
                  : T.marathonDateHint
                : T.targetRaceHint}
            </p>
          )}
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
