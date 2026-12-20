/**
 * TrainingForm — React island
 * Two-column calculator workbench: configuration form on the left,
 * single authoritative engine-backed live output panel on the right.
 */

import {
  type KeyboardEvent,
  type SubmitEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { panelProps, tabProps, tabIndexForKey } from './tabs';
import {
  DISTANCE_METERS,
  type Locale,
  type RaceDistance,
  type SavedPlan,
  type Unit,
  type UserInput,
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
  locale: Locale;
  title?: string;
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
    meters: DISTANCE_METERS['42K'],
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
    meters: DISTANCE_METERS['21K'],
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
    meters: DISTANCE_METERS['15K'],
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
    meters: DISTANCE_METERS['10K'],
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
    meters: DISTANCE_METERS['5K'],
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
    meters: DISTANCE_METERS['2MI'],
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
    meters: DISTANCE_METERS['3200M'],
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
    meters: DISTANCE_METERS['3K'],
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
    meters: DISTANCE_METERS['1MI'],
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
    meters: DISTANCE_METERS['1600M'],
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
    meters: DISTANCE_METERS['1500M'],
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
    meters: 0,
  },
] as const satisfies ReadonlyArray<{
  value: RaceDistance;
  labels: Record<Locale, string>;
  meters: number;
}>;

const OUTPUT_TABS = ['nsa', 'vdot'] as const;

const EQUIV_LABELS: Record<string, Record<Locale, string>> = {
  '42K': {
    en: 'Marathon',
    it: 'Maratona',
    'pt-BR': 'Maratona',
    es: 'Maratón',
    ko: '마라톤',
    de: 'Marathon',
    fr: 'Marathon',
  },
  '21K': {
    en: 'Half Marathon',
    it: 'Mezza maratona',
    'pt-BR': 'Meia maratona',
    es: 'Media Maratón',
    ko: '하프 마라톤',
    de: 'Halbmarathon',
    fr: 'Semi-marathon',
  },
  '15K': {
    en: '15K',
    it: '15K',
    'pt-BR': '15K',
    es: '15K',
    ko: '15K',
    de: '15K',
    fr: '15K',
  },
  '10K': {
    en: '10K',
    it: '10K',
    'pt-BR': '10K',
    es: '10K',
    ko: '10K',
    de: '10K',
    fr: '10K',
  },
  '5K': {
    en: '5K',
    it: '5K',
    'pt-BR': '5K',
    es: '5K',
    ko: '5K',
    de: '5K',
    fr: '5K',
  },
};

const SHORT_DAY_NAMES: Record<Locale, readonly string[]> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
  'pt-BR': ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
  es: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  ko: ['월', '화', '수', '목', '금', '토', '일'],
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  fr: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
};

export default function TrainingForm({
  locale,
  title,
  initialValues,
  onSubmitPlan,
  onCancel,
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
  const [marathonDate, setMarathonDate] = useState(initial.marathonDate);
  const [fieldErrors, setFieldErrors] = useState<TrainingFormFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [outputTab, setOutputTab] = useState<'nsa' | 'vdot'>('nsa');
  const [vdotSubTab, setVdotSubTab] = useState<'training' | 'equivalent'>(
    'training',
  );
  const startedRef = useRef(false);
  const outputTabRefs = useRef<
    Record<'nsa' | 'vdot', HTMLButtonElement | null>
  >({
    nsa: null,
    vdot: null,
  });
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
  const marathonDateId = useId();
  const marathonDateErrorId = useId();
  const unitLabelId = useId();
  const outputTabIdPrefix = useId();

  // Earliest selectable marathon date: today in the user's local calendar.
  const todayISO = getLocalTodayISO();

  const weeklyHours = Number(weeklyHoursRaw);
  const validHours = isValidWeeklyHours(weeklyHours);
  const matchedPlan = getPlanByHours(weeklyHours);
  const customDistance = parseFloat(customDistanceRaw);
  const customDistanceMin = minCustomDistanceForUnit(customDistanceUnit);
  const customDistanceMax = maxCustomDistanceForUnit(customDistanceUnit);

  const handleOutputTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const nextIndex = tabIndexForKey(e.key, index, OUTPUT_TABS.length);
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = OUTPUT_TABS[nextIndex];
    setOutputTab(nextTab);
    outputTabRefs.current[nextTab]?.focus();
  };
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
      marathonDate: marathonDate || undefined,
    }),
    [
      customDistance,
      customDistanceUnit,
      marathonDate,
      matchedPlan.hours,
      raceDistance,
      raceTime,
      unit,
    ],
  );

  const livePreview = useMemo(() => computeLivePreview(baseInput), [baseInput]);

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

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    const { errors, firstInvalidField } = validateTrainingFormInput({
      raceDistance,
      raceTime,
      customDistanceRaw,
      customDistanceUnit,
      weeklyHoursRaw,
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
      const input: UserInput = baseInput;
      const plan = createPlan(input);
      if (!onSubmitPlan) savePlan(plan);
      trackEvent('training_plan_generate', {
        locale,
        raceDistance,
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

  const T = {
    en: {
      raceDistance: 'Race distance',
      raceTime: 'Recent race time',
      customDistance: 'Custom distance',
      customDistanceUnit: 'Custom distance unit',
      hours: 'Weekly training hours',
      hoursHint: 'Nearest plan:',
      unitLabel: 'Unit',
      submit: 'Generate plan',
      updatePlan: 'Update plan',
      cancel: 'Cancel',
      marathonDateLabel: 'Marathon date (optional)',
      sampleBadge: 'Live sample',
      liveBadge: 'Live paces',
      tabNsa: 'NSA / NSM Week',
      tabVdot: 'VDOT Zones',
      outputTabsLabel: 'Live pace view',
      easySession: '{minutes} min easy',
      doubleEasySession: '{morning} + {afternoon} min easy',
      liveFooter: 'Updates live as you type or switch km / mi',
      vdotTraining: 'Zones',
      vdotEquivalent: 'Equivalents',
      vdotEasy: 'Easy (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Threshold (T)',
      vdotInterval: 'Interval (I)',
      vdotRepetition: 'Repetition (R)',
    },
    it: {
      raceDistance: 'Distanza di gara',
      raceTime: 'Tempo di gara recente',
      customDistance: 'Distanza personalizzata',
      customDistanceUnit: 'Unità della distanza personalizzata',
      hours: 'Ore settimanali',
      hoursHint: 'Piano più vicino:',
      unitLabel: 'Unità',
      submit: 'Genera il piano',
      updatePlan: 'Aggiorna piano',
      cancel: 'Annulla',
      marathonDateLabel: 'Data della maratona (facoltativa)',
      sampleBadge: 'Esempio live',
      liveBadge: 'Ritmi live',
      tabNsa: 'Settimana NSA / NSM',
      tabVdot: 'Zone VDOT',
      outputTabsLabel: 'Vista ritmi live',
      easySession: '{minutes} min corsa lenta',
      doubleEasySession: '{morning} + {afternoon} min lenta',
      liveFooter: 'Si aggiorna dal vivo digitando o cambiando km / mi',
      vdotTraining: 'Zone',
      vdotEquivalent: 'Equivalenze',
      vdotEasy: 'Lento (E)',
      vdotMarathon: 'Maratona (M)',
      vdotThreshold: 'Soglia (T)',
      vdotInterval: 'Intervallo (I)',
      vdotRepetition: 'Ripetizione (R)',
    },
    'pt-BR': {
      raceDistance: 'Distância da prova',
      raceTime: 'Tempo de prova recente',
      customDistance: 'Distância personalizada',
      customDistanceUnit: 'Unidade da distância personalizada',
      hours: 'Horas de treino / semana',
      hoursHint: 'Plano mais próximo:',
      unitLabel: 'Unidade',
      submit: 'Gerar plano',
      updatePlan: 'Atualizar plano',
      cancel: 'Cancelar',
      marathonDateLabel: 'Data da maratona (opcional)',
      sampleBadge: 'Exemplo ao vivo',
      liveBadge: 'Ritmos ao vivo',
      tabNsa: 'Semana NSA / NSM',
      tabVdot: 'Zonas VDOT',
      outputTabsLabel: 'Visualização de ritmos',
      easySession: '{minutes} min leve',
      doubleEasySession: '{morning} + {afternoon} min leve',
      liveFooter: 'Atualiza ao vivo ao digitar ou trocar km / mi',
      vdotTraining: 'Zonas',
      vdotEquivalent: 'Equivalências',
      vdotEasy: 'Leve (E)',
      vdotMarathon: 'Maratona (M)',
      vdotThreshold: 'Limiar (T)',
      vdotInterval: 'Intervalado (I)',
      vdotRepetition: 'Repetição (R)',
    },
    es: {
      raceDistance: 'Distancia de carrera',
      raceTime: 'Marca reciente',
      customDistance: 'Distancia personalizada',
      customDistanceUnit: 'Unidad de distancia personalizada',
      hours: 'Horas / semana',
      hoursHint: 'Plan más cercano:',
      unitLabel: 'Unidad',
      submit: 'Generar plan',
      updatePlan: 'Actualizar plan',
      cancel: 'Cancelar',
      marathonDateLabel: 'Fecha del maratón (opcional)',
      sampleBadge: 'Ejemplo en vivo',
      liveBadge: 'Ritmos en vivo',
      tabNsa: 'Semana NSA / NSM',
      tabVdot: 'Zonas VDOT',
      outputTabsLabel: 'Vista de ritmos en vivo',
      easySession: '{minutes} min fácil',
      doubleEasySession: '{morning} + {afternoon} min fácil',
      liveFooter: 'Se actualiza al instante al escribir o cambiar km / mi',
      vdotTraining: 'Zonas',
      vdotEquivalent: 'Equivalentes',
      vdotEasy: 'Fácil (E)',
      vdotMarathon: 'Maratón (M)',
      vdotThreshold: 'Umbral (T)',
      vdotInterval: 'Intervalo (I)',
      vdotRepetition: 'Repetición (R)',
    },
    ko: {
      raceDistance: '레이스 거리',
      raceTime: '최근 레이스 기록',
      customDistance: '사용자 지정 거리',
      customDistanceUnit: '사용자 지정 거리 단위',
      hours: '주간 훈련 시간',
      hoursHint: '가장 가까운 플랜:',
      unitLabel: '단위',
      submit: '플랜 생성',
      updatePlan: '플랜 업데이트',
      cancel: '취소',
      marathonDateLabel: '마라톤 날짜(선택)',
      sampleBadge: '실시간 예시',
      liveBadge: '실시간 페이스',
      tabNsa: 'NSA / NSM 주간',
      tabVdot: 'VDOT 구역',
      outputTabsLabel: '실시간 페이스 보기',
      easySession: '{minutes}분 이지',
      doubleEasySession: '{morning} + {afternoon}분 이지',
      liveFooter: '입력하거나 km / mi를 바꾸면 즉시 업데이트됩니다',
      vdotTraining: '훈련 구역',
      vdotEquivalent: '등가 기록',
      vdotEasy: '이지 (E)',
      vdotMarathon: '마라톤 (M)',
      vdotThreshold: '역치 (T)',
      vdotInterval: '인터벌 (I)',
      vdotRepetition: '반복 (R)',
    },
    de: {
      raceDistance: 'Renndistanz',
      raceTime: 'Aktuelle Rennzeit',
      customDistance: 'Eigene Distanz',
      customDistanceUnit: 'Einheit der eigenen Distanz',
      hours: 'Trainingsstunden / Woche',
      hoursHint: 'Nächster Plan:',
      unitLabel: 'Einheit',
      submit: 'Plan generieren',
      updatePlan: 'Plan aktualisieren',
      cancel: 'Abbrechen',
      marathonDateLabel: 'Marathon-Datum (optional)',
      sampleBadge: 'Live-Beispiel',
      liveBadge: 'Live-Paces',
      tabNsa: 'NSA / NSM Woche',
      tabVdot: 'VDOT-Zonen',
      outputTabsLabel: 'Live-Pace-Ansicht',
      easySession: '{minutes} min locker',
      doubleEasySession: '{morning} + {afternoon} min locker',
      liveFooter: 'Aktualisiert live beim Tippen oder Wechseln von km / mi',
      vdotTraining: 'Zonen',
      vdotEquivalent: 'Äquivalente',
      vdotEasy: 'Locker (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Schwelle (T)',
      vdotInterval: 'Intervall (I)',
      vdotRepetition: 'Wiederholung (R)',
    },
    fr: {
      raceDistance: 'Distance de course',
      raceTime: 'Temps de course récent',
      customDistance: 'Distance personnalisée',
      customDistanceUnit: 'Unité de distance personnalisée',
      hours: 'Heures / semaine',
      hoursHint: 'Plan le plus proche :',
      unitLabel: 'Unité',
      submit: 'Générer le plan',
      updatePlan: 'Mettre à jour',
      cancel: 'Annuler',
      marathonDateLabel: 'Date du marathon (optionnel)',
      sampleBadge: 'Exemple en direct',
      liveBadge: 'Allures en direct',
      tabNsa: 'Semaine NSA / NSM',
      tabVdot: 'Zones VDOT',
      outputTabsLabel: "Vue d'allures en direct",
      easySession: '{minutes} min facile',
      doubleEasySession: '{morning} + {afternoon} min facile',
      liveFooter: 'Mise à jour en direct en tapant ou en changeant km / mi',
      vdotTraining: 'Zones',
      vdotEquivalent: 'Équivalents',
      vdotEasy: 'Facile (E)',
      vdotMarathon: 'Marathon (M)',
      vdotThreshold: 'Seuil (T)',
      vdotInterval: 'Intervalle (I)',
      vdotRepetition: 'Répétition (R)',
    },
  }[locale];

  const effectiveDistanceLabel = useMemo(() => {
    if (livePreview.isSample) return '5K';
    if (
      livePreview.effectiveRaceDistance === 'custom' &&
      Number.isFinite(customDistance)
    ) {
      return `${customDistance} ${customDistanceUnit === 'mile' ? 'mi' : 'km'}`;
    }
    const found = RACE_OPTIONS.find(
      (option) => option.value === livePreview.effectiveRaceDistance,
    );
    return found?.labels[locale] ?? '5K';
  }, [
    customDistance,
    customDistanceUnit,
    livePreview.effectiveRaceDistance,
    livePreview.isSample,
    locale,
  ]);

  const formattedPlanLabel = formatWeeklyPlanLabel(
    compact && initialValues?.runDays
      ? buildAdaptedWeeklyPlan(weeklyHours, initialValues).label
      : livePreview.weeklyPlan.label,
    locale,
  );

  const badgeText = `${
    livePreview.isSample ? T.sampleBadge : T.liveBadge
  } · ${livePreview.effectiveRaceTime} ${effectiveDistanceLabel} · ${formattedPlanLabel}`;

  const shortDays = SHORT_DAY_NAMES[locale];

  const weeklyHoursField = (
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
          {T.hoursHint} <strong>{formattedPlanLabel}</strong>
        </p>
      )}
    </div>
  );

  const marathonDateField = (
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
        aria-describedby={marathonDateError ? marathonDateErrorId : undefined}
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
    </div>
  );

  const formContent = (
    <form
      className="tf-form"
      onSubmit={handleSubmit}
      onFocusCapture={trackFormStart}
      noValidate
    >
      {/* Row 1: Race distance + Recent race time */}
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
            className={`form-input tf-time-input${
              raceTimeError ? ' is-invalid' : ''
            }`}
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
        <div className="tf-row tf-custom-distance">
          <div className="form-group">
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
          </div>
          <div className="form-group">
            <span className="form-label">{T.customDistanceUnit}</span>
            <div
              className="unit-toggle tf-unit"
              role="group"
              aria-label={T.customDistanceUnit}
            >
              {(['km', 'mile'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={customDistanceUnit === u}
                  className={`unit-toggle-btn tf-unit-btn ${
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
        </div>
      )}

      {compact ? (
        <div className="tf-row">
          {weeklyHoursField}
          {marathonDateField}
        </div>
      ) : (
        <>
          {/* Row 2: Weekly training hours + km/mi Unit toggle */}
          <div className="tf-row tf-row-hours-unit">
            {weeklyHoursField}
            <div className="form-group">
              <span className="form-label" id={unitLabelId}>
                {T.unitLabel}
              </span>
              <div
                className="unit-toggle tf-unit"
                role="group"
                aria-labelledby={unitLabelId}
              >
                {(['km', 'mile'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={unit === u}
                    className={`unit-toggle-btn tf-unit-btn ${
                      unit === u ? 'is-active' : ''
                    }`}
                    onClick={() => setUnit(u)}
                  >
                    {u === 'km' ? 'km' : 'mi'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 3: Optional Marathon date */}
          {marathonDateField}
        </>
      )}

      {onCancel ? (
        <div className="tf-actions">
          <button
            className="btn btn-secondary"
            type="button"
            onClick={onCancel}
          >
            {T.cancel}
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={submitting}
          >
            {submitting ? '...' : onSubmitPlan ? T.updatePlan : T.submit}
          </button>
        </div>
      ) : (
        <button
          type="submit"
          className="btn tf-submit-btn"
          disabled={submitting}
        >
          {submitting ? '...' : onSubmitPlan ? T.updatePlan : T.submit}
        </button>
      )}
    </form>
  );

  return (
    <div className={compact ? 'tf tf--compact' : 'tf-workbench'}>
      {/* Left column (or standalone inline editor in compact mode) */}
      {compact ? (
        formContent
      ) : (
        <div className="tf-form-card">
          {title && <h2 className="tf-card-title">{title}</h2>}
          {formContent}
        </div>
      )}

      {/* Right column: Single dark navy live output panel */}
      {!compact && (
        <aside
          className="tf-output-panel surface-dark"
          aria-live="polite"
          aria-atomic="false"
          aria-label={outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
        >
          <div className="tf-output-body">
            <div className="tf-output-topbar">
              <span
                className={`tf-output-badge ${
                  livePreview.isSample ? 'is-sample' : 'is-live'
                }`}
              >
                {badgeText}
              </span>

              <div
                className="tf-output-tabs"
                role="tablist"
                aria-label={T.outputTabsLabel}
              >
                {OUTPUT_TABS.map((tabKey, index) => {
                  const isActive = outputTab === tabKey;
                  const label = tabKey === 'nsa' ? T.tabNsa : T.tabVdot;
                  return (
                    <button
                      key={tabKey}
                      ref={(el) => {
                        outputTabRefs.current[tabKey] = el;
                      }}
                      {...tabProps(outputTabIdPrefix, tabKey, outputTab)}
                      type="button"
                      className={`tf-output-tab ${isActive ? 'is-active' : ''}`}
                      onClick={() => setOutputTab(tabKey)}
                      onKeyDown={(e) => handleOutputTabKeyDown(e, index)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="tf-output-head">
              <h3 className="tf-output-title">
                {outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
              </h3>
              {outputTab === 'vdot' && livePreview.vdot && (
                <div className="tf-vdot-meta">
                  <span className="tf-vdot-pill">
                    VDOT <strong>{livePreview.vdot.vdot}</strong>
                  </span>
                  <div className="tf-vdot-subtabs" role="group">
                    <button
                      type="button"
                      aria-pressed={vdotSubTab === 'training'}
                      className={`tf-vdot-subtab ${
                        vdotSubTab === 'training' ? 'is-active' : ''
                      }`}
                      onClick={() => setVdotSubTab('training')}
                    >
                      {T.vdotTraining}
                    </button>
                    <button
                      type="button"
                      aria-pressed={vdotSubTab === 'equivalent'}
                      className={`tf-vdot-subtab ${
                        vdotSubTab === 'equivalent' ? 'is-active' : ''
                      }`}
                      onClick={() => setVdotSubTab('equivalent')}
                    >
                      {T.vdotEquivalent}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* NSA / NSM Week tabpanel */}
            <div
              {...panelProps(outputTabIdPrefix, 'nsa', outputTab)}
              className="tf-session-list"
            >
              {livePreview.weekSessions.map((row) => {
                const dayLabel = shortDays[row.dayIndex] ?? '';
                const detailText =
                  row.kind === 'subT'
                    ? t('plan.totalMinutes').replace(
                        '{minutes}',
                        String(row.totalDurationMin),
                      )
                    : null;
                const easyTitle = row.doubleDurationsMin
                  ? T.doubleEasySession
                      .replace('{morning}', String(row.doubleDurationsMin[0]))
                      .replace('{afternoon}', String(row.doubleDurationsMin[1]))
                  : T.easySession.replace(
                      '{minutes}',
                      String(row.totalDurationMin),
                    );

                return (
                  <div className="tf-session-card" key={row.dayIndex}>
                    <span className="tf-session-day">{dayLabel}</span>
                    <div className="tf-session-main">
                      {row.kind === 'subT' ? (
                        <>
                          <strong>
                            {row.reps} x {row.repDurationMin} min
                          </strong>
                          {detailText && (
                            <span className="tf-session-detail">
                              ({detailText})
                            </span>
                          )}
                        </>
                      ) : (
                        <strong>{easyTitle}</strong>
                      )}
                    </div>
                    <em className="tf-session-pace">{row.paceWithUnit}</em>
                  </div>
                );
              })}
            </div>

            {/* VDOT Zones tabpanel */}
            <div
              {...panelProps(outputTabIdPrefix, 'vdot', outputTab)}
              className="tf-vdot-panel"
            >
              {livePreview.vdot && vdotSubTab === 'training' && (
                <div className="tf-vdot-rows">
                  <div className="tf-vdot-row">
                    <span className="tf-vdot-label">{T.vdotEasy}</span>
                    <em className="tf-session-pace">
                      {livePreview.vdot.zones.easyRange}
                    </em>
                  </div>
                  <div className="tf-vdot-row">
                    <span className="tf-vdot-label">{T.vdotMarathon}</span>
                    <em className="tf-session-pace">
                      {livePreview.vdot.zones.marathon}
                    </em>
                  </div>
                  <div className="tf-vdot-row">
                    <span className="tf-vdot-label">{T.vdotThreshold}</span>
                    <em className="tf-session-pace">
                      {livePreview.vdot.zones.threshold}
                    </em>
                  </div>
                  <div className="tf-vdot-row">
                    <span className="tf-vdot-label">{T.vdotInterval}</span>
                    <em className="tf-session-pace">
                      {livePreview.vdot.zones.interval}
                    </em>
                  </div>
                  <div className="tf-vdot-row">
                    <span className="tf-vdot-label">{T.vdotRepetition}</span>
                    <em className="tf-session-pace">
                      {livePreview.vdot.zones.repetition}
                    </em>
                  </div>
                </div>
              )}

              {livePreview.vdot && vdotSubTab === 'equivalent' && (
                <div className="tf-vdot-rows">
                  {livePreview.vdot.raceEquivalents.map((eq) => (
                    <div className="tf-vdot-row" key={eq.distance}>
                      <span className="tf-vdot-label">
                        {EQUIV_LABELS[eq.distance][locale]}
                      </span>
                      <div className="tf-vdot-equiv-values">
                        <span className="tf-vdot-equiv-time">{eq.time}</span>
                        <em className="tf-session-pace">{eq.paceWithUnit}</em>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <p className="tf-output-footer">{T.liveFooter}</p>
        </aside>
      )}

      <style>{`
        .tf-workbench {
          display: grid;
          grid-template-columns: 1fr;
          gap: var(--space-5);
          align-items: stretch;
        }
        @media (min-width: 960px) {
          .tf-workbench {
            grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.95fr);
            gap: var(--space-6);
          }
        }

        /* Left white form card */
        .tf-form-card {
          display: flex;
          flex-direction: column;
          padding: clamp(1.25rem, 2.4vw, 1.75rem);
          background: var(--paper);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-2xl);
          box-shadow: var(--shadow-md);
        }
        .tf-card-title {
          margin: 0 0 var(--space-5);
          color: var(--ink);
          font-family: var(--font-sans);
          font-size: var(--text-xl);
          font-weight: var(--font-semibold);
          letter-spacing: -0.015em;
          line-height: 1.25;
        }
        .tf-form {
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
        }
        .tf-form .form-group {
          gap: 0.375rem;
        }
        .tf-form .form-label {
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-secondary);
        }
        .tf-form .form-input,
        .tf-form .form-select {
          min-height: 2.85rem;
          padding: 0.55rem 0.85rem;
          font-size: var(--text-sm);
          font-weight: var(--font-medium);
          border-radius: var(--radius-md);
        }
        .tf-actions {
          display: flex;
          gap: var(--space-3);
          justify-content: flex-end;
          flex-wrap: wrap;
          margin-top: var(--space-6);
        }
        .tf-actions button:only-child { width: 100%; }
        .tf--compact .form-group { min-width: 0; }
        .tf-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: var(--space-4);
          align-items: start;
        }
        .tf-row-hours-unit {
          grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.9fr);
        }
        .tf-time-input {
          font-family: var(--font-mono);
          font-variant-numeric: tabular-nums;
        }
        .tf-hours-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }
        .tf-hours-input {
          width: 100%;
          padding-right: 4.5rem;
          font-family: var(--font-mono);
          font-weight: var(--font-semibold);
          font-variant-numeric: tabular-nums;
        }
        .tf-hours-unit {
          position: absolute;
          right: var(--space-3);
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          pointer-events: none;
        }
        .tf-hours-hint {
          margin: 0;
          font-size: 0.72rem;
          color: var(--color-text-muted);
        }
        .tf-hours-hint strong {
          color: var(--ink);
          font-weight: var(--font-semibold);
        }
        .tf-date-input {
          width: 100%;
          font-family: var(--font-mono);
        }
        .tf-unit {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 3px;
          width: 100%;
          min-height: 2.85rem;
          padding: 3px;
          background: var(--mist);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
        }
        .tf-unit-btn {
          min-width: 0;
          padding: 0.45rem var(--space-3);
          font-family: var(--font-sans);
          font-size: var(--text-sm);
          font-weight: var(--font-medium);
          color: var(--color-text-secondary);
          background: transparent;
          border: 0;
          border-radius: calc(var(--radius-md) - 3px);
          cursor: pointer;
          transition:
            background var(--transition-fast),
            color var(--transition-fast),
            box-shadow var(--transition-fast);
        }
        .tf-unit-btn:hover {
          color: var(--ink);
        }
        .tf-unit-btn.is-active {
          background: var(--paper);
          color: var(--ink);
          font-weight: var(--font-semibold);
          box-shadow: var(--shadow-sm);
        }
        .tf-submit-btn {
          width: 100%;
          min-height: 3rem;
          margin-top: var(--space-1);
          padding: 0.8rem var(--space-6);
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          color: #ffffff;
          background: var(--ink);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-sm);
        }
        .tf-submit-btn:hover:not(:disabled) {
          background: #173452;
          color: #ffffff;
          transform: translateY(-1px);
        }

        /* Right dark navy live output panel */
        .tf-output-panel {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(1.25rem, 2.4vw, 1.75rem);
          color: #e2e8f0;
          background: var(--ink);
          border-radius: var(--radius-2xl);
          box-shadow: var(--shadow-lg);
        }
        .tf-output-topbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-2);
          margin-bottom: var(--space-4);
        }
        .tf-output-badge {
          font-size: 0.72rem;
          font-weight: var(--font-medium);
          letter-spacing: 0.01em;
          color: #fb7185;
        }
        .tf-output-badge.is-live {
          color: #6ee7b7;
        }
        .tf-output-tabs {
          display: inline-flex;
          gap: 2px;
          padding: 3px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: var(--radius-sm);
        }
        .tf-output-tab {
          padding: 0.3rem 0.65rem;
          font-family: var(--font-sans);
          font-size: 0.72rem;
          font-weight: var(--font-medium);
          color: #94a3b8;
          background: transparent;
          border: 0;
          border-radius: 0.35rem;
          cursor: pointer;
          white-space: nowrap;
          transition:
            background var(--transition-fast),
            color var(--transition-fast);
        }
        .tf-output-tab:hover {
          color: #ffffff;
        }
        .tf-output-tab.is-active {
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
          font-weight: var(--font-semibold);
        }
        .tf-output-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-2);
          margin-bottom: var(--space-3);
        }
        .tf-output-title {
          margin: 0;
          color: #ffffff;
          font-family: var(--font-sans);
          font-size: var(--text-lg);
          font-weight: var(--font-semibold);
          letter-spacing: -0.01em;
        }
        .tf-vdot-meta {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
        }
        .tf-vdot-pill {
          padding: 0.18rem 0.55rem;
          font-size: 0.72rem;
          color: #cbd5e1;
          background: rgba(255, 255, 255, 0.1);
          border-radius: var(--radius-full);
          font-variant-numeric: tabular-nums;
        }
        .tf-vdot-pill strong {
          color: #ffffff;
          font-weight: var(--font-semibold);
        }
        .tf-vdot-subtabs {
          display: inline-flex;
          gap: 2px;
          padding: 2px;
          background: rgba(255, 255, 255, 0.06);
          border-radius: 0.35rem;
        }
        .tf-vdot-subtab {
          padding: 0.2rem 0.5rem;
          font-family: var(--font-sans);
          font-size: 0.68rem;
          font-weight: var(--font-medium);
          color: #94a3b8;
          background: transparent;
          border: 0;
          border-radius: 0.25rem;
          cursor: pointer;
        }
        .tf-vdot-subtab.is-active {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.15);
          font-weight: var(--font-semibold);
        }

        /* NSA / NSM Week session rows */
        .tf-session-list[hidden],
        .tf-vdot-panel[hidden] {
          display: none;
        }
        .tf-session-list,
        .tf-vdot-rows {
          display: flex;
          flex-direction: column;
        }
        .tf-session-card {
          display: grid;
          grid-template-columns: 2.5rem minmax(0, 1fr) auto;
          gap: var(--space-3);
          align-items: baseline;
          padding: 0.78rem 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          font-size: var(--text-sm);
        }
        .tf-session-card:last-child {
          border-bottom: none;
        }
        .tf-session-day {
          color: #94a3b8;
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
        }
        .tf-session-main {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 0.35rem;
          min-width: 0;
        }
        .tf-session-main strong {
          color: #f1f5f9;
          font-weight: var(--font-medium);
        }
        .tf-session-detail {
          display: inline;
          color: #94a3b8;
          font-size: var(--text-xs);
        }
        .tf-session-pace {
          color: #ffffff;
          font-family: var(--font-mono);
          font-style: normal;
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }

        /* VDOT rows */
        .tf-vdot-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: var(--space-3);
          padding: 0.68rem 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          font-size: var(--text-sm);
        }
        .tf-vdot-row:last-child {
          border-bottom: none;
        }
        .tf-vdot-label {
          color: #e2e8f0;
          font-weight: var(--font-medium);
        }
        .tf-vdot-equiv-values {
          display: inline-flex;
          align-items: baseline;
          gap: var(--space-3);
        }
        .tf-vdot-equiv-time {
          color: #94a3b8;
          font-family: var(--font-mono);
          font-size: var(--text-xs);
          font-variant-numeric: tabular-nums;
        }

        .tf-output-footer {
          margin: var(--space-4) 0 0;
          padding-top: var(--space-3);
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          color: #94a3b8;
          font-size: 0.72rem;
          line-height: 1.4;
        }

        @media (max-width: 560px) {
          .tf-row,
          .tf-row-hours-unit {
            grid-template-columns: 1fr;
          }
          .tf-session-card {
            grid-template-columns: 2.25rem minmax(0, 1fr) auto;
            gap: var(--space-2);
          }
        }
      `}</style>
    </div>
  );
}
