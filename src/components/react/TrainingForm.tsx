/**
 * TrainingForm — React island
 * Collects a race result, weekly hours, and unit, then saves plan and redirects.
 */

import {
  type SubmitEvent,
  type KeyboardEvent,
  useState,
  useId,
  useMemo,
  useRef,
} from 'react';
import { panelProps, tabProps, tabIndexForKey } from './tabs';
import {
  DISTANCE_METERS,
  MIN_CUSTOM_DISTANCE_METERS,
  type TaperTargetRace,
  type SavedPlan,
  type UserInput,
  type Locale,
  type RaceDistance,
  type Unit,
  type Distance,
} from '../../types';
import {
  parseTime,
  formatPace,
  formatTime,
  formatTimeInput,
} from '../../lib/paces';
import {
  calculateVDOT,
  getTrainingPacesFromVDOT,
  estimateRaceTime,
} from '../../lib/vdot';
import { createPlan, resolve5KSeconds } from '../../lib/plan-generator';
import {
  getLocalTodayISO,
  isValidRaceSpeed,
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
import { trackEvent } from '../../lib/analytics';
import { formatWeeklyPlanLabel, useTranslations } from '../../i18n/ui';
import { resolveInitialFormValues } from '../../lib/form-defaults';
import { getTrainingFormErrorMessage } from '../../i18n/training-form-errors';

interface Props {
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

const EQUIV_DISTANCES: Distance[] = ['42K', '21K', '15K', '10K', '5K'];
const VDOT_TABS = ['training', 'equivalent'] as const;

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
  const [vdotTab, setVdotTab] = useState<'training' | 'equivalent'>('training');
  const startedRef = useRef(false);
  const vdotTabRefs = useRef<
    Record<'training' | 'equivalent', HTMLButtonElement | null>
  >({
    training: null,
    equivalent: null,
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
  const targetRaceLabelId = useId();
  const targetRaceDateId = useId();
  const marathonDateErrorId = useId();
  const unitLabelId = useId();
  const vdotTabIdPrefix = useId();

  // Earliest selectable target race date: today in the user's local calendar.
  const todayISO = getLocalTodayISO();

  const weeklyHours = Number(weeklyHoursRaw);
  const validHours = isValidWeeklyHours(weeklyHours);
  const matchedPlan = getPlanByHours(weeklyHours);
  const customDistance = parseFloat(customDistanceRaw);
  const customDistanceMin = minCustomDistanceForUnit(customDistanceUnit);
  const customDistanceMax = maxCustomDistanceForUnit(customDistanceUnit);

  const unitLabel = unit === 'km' ? 'min/km' : 'min/mi';
  const handleVdotTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const nextIndex = tabIndexForKey(e.key, index, VDOT_TABS.length);
    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = VDOT_TABS[nextIndex];
    setVdotTab(nextTab);
    vdotTabRefs.current[nextTab]?.focus();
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
      targetRace: targetRace || undefined,
      targetRaceDate: targetRaceDate || undefined,
      marathonDate:
        targetRace === 'marathon' && targetRaceDate
          ? targetRaceDate
          : undefined,
    }),
    [
      customDistance,
      customDistanceUnit,
      matchedPlan.hours,
      raceDistance,
      raceTime,
      targetRace,
      targetRaceDate,
      unit,
    ],
  );

  // Live pace preview
  const preview = useMemo(() => {
    if (!raceTime || !validHours) return null;
    try {
      const fiveK = resolve5KSeconds(baseInput);
      if (!fiveK || fiveK <= 0) return null;
      const plan = createPlan(baseInput);
      const p = plan.paces;
      return {
        rep3: formatPace(p.rep3min, unit),
        rep6: formatPace(p.rep6min, unit),
        rep10: formatPace(p.rep10min, unit),
        easy: formatPace(p.easy, unit),
      };
    } catch {
      return null;
    }
  }, [baseInput, raceTime, unit, validHours]);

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

  const sessionPreview = useMemo(() => {
    if (!preview) return [];

    const dayNames = {
      en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      it: ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'],
      'pt-BR': [
        'Segunda-feira',
        'Terça-feira',
        'Quarta-feira',
        'Quinta-feira',
        'Sexta-feira',
        'Sábado',
      ],
      es: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
      ko: ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
      de: [
        'Montag',
        'Dienstag',
        'Mittwoch',
        'Donnerstag',
        'Freitag',
        'Samstag',
      ],
      fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
    }[locale];

    return matchedPlan.days
      .map((session, index) => ({ session, day: dayNames[index] }))
      .filter(({ session }) => session.kind === 'subT')
      .map(({ session, day }) => {
        if (session.kind !== 'subT') return null;
        const pace =
          session.paceColumn === 'rep3min'
            ? preview.rep3
            : session.paceColumn === 'rep6min'
              ? preview.rep6
              : preview.rep10;
        return {
          day,
          title: `${session.reps} x ${session.repDurationMin} min`,
          detail: t('plan.totalMinutes').replace(
            '{minutes}',
            String(session.totalDurationMin),
          ),
          pace,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [locale, matchedPlan.days, preview]);

  const vdotPreview = useMemo(() => {
    if (!raceTime) return null;
    try {
      const totalSeconds = parseTime(raceTime);
      if (!totalSeconds || totalSeconds <= 0) return null;

      let distMeters: number;
      if (raceDistance === 'custom') {
        if (!Number.isFinite(customDistance) || customDistance <= 0)
          return null;
        distMeters =
          customDistance * (customDistanceUnit === 'mile' ? 1609.344 : 1000);
      } else {
        distMeters = DISTANCE_METERS[raceDistance];
      }
      if (distMeters < MIN_CUSTOM_DISTANCE_METERS) return null;
      if (!isValidRaceSpeed(distMeters, totalSeconds)) return null;

      const vdot = calculateVDOT(distMeters, totalSeconds);
      if (!vdot || vdot <= 0) return null;

      const paces = getTrainingPacesFromVDOT(vdot);
      const raceEquivalents = EQUIV_DISTANCES.map((distance) => {
        const secs = estimateRaceTime(vdot, distance);
        const paceKm = secs / (DISTANCE_METERS[distance] / 1000);
        return { label: EQUIV_LABELS[distance][locale], secs, paceKm };
      });

      return { vdot, paces, raceEquivalents };
    } catch {
      return null;
    }
  }, [raceDistance, raceTime, customDistance, customDistanceUnit, locale]);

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

  const T = {
    en: {
      title: 'Configure your plan',
      raceDistance: 'Race distance',
      raceTime: 'Recent race time',
      customDistance: 'Custom distance',
      customDistanceUnit: 'Custom distance unit',
      hint: 'Use a recent race. 5K or 10K usually gives the most precise paces.',
      hours: 'Weekly training hours',
      hoursHint: 'Nearest plan:',
      unitLabel: 'Unit',
      previewTitle: 'Pace preview',
      keySessions: 'Your key sessions',
      submit: 'Generate plan',
      updatePlan: 'Update plan',
      cancel: 'Cancel',
      rep3: '3-min reps',
      rep6: '6-min reps',
      rep10: '10-min reps',
      easyLabel: 'Easy pace',
      targetRaceLabel: 'Target race (optional)',
      targetRaceDateLabel: 'Target race date',
      targetRaceHint: 'Adds a countdown and calendar-dated taper week.',
      marathonDateHint: 'Generates a 15-week marathon build plan.',
      vdotTraining: 'Training',
      vdotEquivalent: 'Equivalent',
      vdotType: 'Type',
      vdotEasy: 'Easy',
      vdotMarathon: 'Marathon',
      vdotThreshold: 'Threshold',
      vdotInterval: 'Interval',
      vdotRepetition: 'Repetition',
      vdotRace: 'Race',
      vdotTime: 'Time',
    },
    it: {
      title: 'Configura il tuo piano',
      raceDistance: 'Distanza di gara',
      raceTime: 'Tempo di gara recente',
      customDistance: 'Distanza personalizzata',
      customDistanceUnit: 'Unità della distanza personalizzata',
      hint: 'Usa un risultato recente. I 5 o 10 km di solito danno i ritmi più precisi.',
      hours: 'Ore di allenamento settimanali',
      hoursHint: 'Piano più vicino:',
      unitLabel: 'Unità',
      previewTitle: 'Anteprima dei ritmi',
      keySessions: 'Le tue sedute principali',
      submit: 'Genera il piano',
      updatePlan: 'Aggiorna piano',
      cancel: 'Annulla',
      rep3: 'Ripetute di 3 min',
      rep6: 'Ripetute di 6 min',
      rep10: 'Ripetute di 10 min',
      easyLabel: 'Ritmo lento',
      targetRaceLabel: 'Gara obiettivo (facoltativa)',
      targetRaceDateLabel: 'Data della gara obiettivo',
      targetRaceHint:
        'Aggiunge il conto alla rovescia e lo scarico con date sul calendario.',
      marathonDateHint:
        'Genera un programma di preparazione maratona di 15 settimane.',
      vdotTraining: 'Allenamento',
      vdotEquivalent: 'Equivalenze',
      vdotType: 'Tipo',
      vdotEasy: 'Lento',
      vdotMarathon: 'Maratona',
      vdotThreshold: 'Soglia',
      vdotInterval: 'Intervallo',
      vdotRepetition: 'Ripetizione',
      vdotRace: 'Gara',
      vdotTime: 'Tempo',
    },
    'pt-BR': {
      title: 'Configure seu plano',
      raceDistance: 'Distância da prova',
      raceTime: 'Tempo de prova recente',
      customDistance: 'Distância personalizada',
      customDistanceUnit: 'Unidade da distância personalizada',
      hint: 'Use um resultado recente. Os 5 ou 10 km costumam fornecer os ritmos mais precisos.',
      hours: 'Horas de treino por semana',
      hoursHint: 'Plano mais próximo:',
      unitLabel: 'Unidade',
      previewTitle: 'Prévia dos ritmos',
      keySessions: 'Seus treinos principais',
      submit: 'Gerar plano',
      updatePlan: 'Atualizar plano',
      cancel: 'Cancelar',
      rep3: 'Repetições de 3 min',
      rep6: 'Repetições de 6 min',
      rep10: 'Repetições de 10 min',
      easyLabel: 'Ritmo leve',
      targetRaceLabel: 'Prova alvo (opcional)',
      targetRaceDateLabel: 'Data da prova alvo',
      targetRaceHint:
        'Adiciona contagem regressiva e semana de polimento com datas.',
      marathonDateHint: 'Gera uma preparação de maratona de 15 semanas.',
      vdotTraining: 'Treino',
      vdotEquivalent: 'Equivalências',
      vdotType: 'Tipo',
      vdotEasy: 'Leve',
      vdotMarathon: 'Maratona',
      vdotThreshold: 'Limiar',
      vdotInterval: 'Intervalado',
      vdotRepetition: 'Repetição',
      vdotRace: 'Prova',
      vdotTime: 'Tempo',
    },
    es: {
      title: 'Configura tu plan',
      raceDistance: 'Distancia de carrera',
      raceTime: 'Marca reciente',
      customDistance: 'Distancia personalizada',
      customDistanceUnit: 'Unidad de distancia personalizada',
      hint: 'Usa una carrera reciente. 5K o 10K suelen dar ritmos más precisos.',
      hours: 'Horas de entrenamiento / semana',
      hoursHint: 'Plan más cercano:',
      unitLabel: 'Unidad',
      previewTitle: 'Vista previa de ritmos',
      keySessions: 'Tus sesiones clave',
      submit: 'Generar plan',
      updatePlan: 'Actualizar plan',
      cancel: 'Cancelar',
      rep3: 'Intervalos 3 min',
      rep6: 'Intervalos 6 min',
      rep10: 'Intervalos 10 min',
      easyLabel: 'Ritmo fácil',
      targetRaceLabel: 'Carrera objetivo (opcional)',
      targetRaceDateLabel: 'Fecha de la carrera objetivo',
      targetRaceHint:
        'Añade cuenta atrás y semana de tapering con fechas en calendario.',
      marathonDateHint: 'Genera un plan de maratón de 15 semanas.',
      vdotTraining: 'Entrenamiento',
      vdotEquivalent: 'Equivalente',
      vdotType: 'Tipo',
      vdotEasy: 'Fácil',
      vdotMarathon: 'Maratón',
      vdotThreshold: 'Umbral',
      vdotInterval: 'Intervalo',
      vdotRepetition: 'Repetición',
      vdotRace: 'Carrera',
      vdotTime: 'Tiempo',
    },
    ko: {
      title: '플랜 설정',
      raceDistance: '레이스 거리',
      raceTime: '최근 레이스 기록',
      customDistance: '사용자 지정 거리',
      customDistanceUnit: '사용자 지정 거리 단위',
      hint: '최근 레이스 기록을 사용하세요. 5K 또는 10K가 가장 정확한 페이스를 제공합니다.',
      hours: '주간 훈련 시간',
      hoursHint: '가장 가까운 플랜:',
      unitLabel: '단위',
      previewTitle: '페이스 미리보기',
      keySessions: '핵심 세션',
      submit: '플랜 생성',
      updatePlan: '플랜 업데이트',
      cancel: '취소',
      rep3: '3분 반복',
      rep6: '6분 반복',
      rep10: '10분 반복',
      easyLabel: '이지 페이스',
      targetRaceLabel: '목표 레이스 (선택)',
      targetRaceDateLabel: '목표 레이스 날짜',
      targetRaceHint: '카운트다운과 날짜별 테이퍼링 주간을 추가합니다.',
      marathonDateHint: '15주 마라톤 빌드업 플랜을 생성합니다.',
      vdotTraining: '훈련',
      vdotEquivalent: '등가',
      vdotType: '유형',
      vdotEasy: '이지',
      vdotMarathon: '마라톤',
      vdotThreshold: '역치',
      vdotInterval: '인터벌',
      vdotRepetition: '반복',
      vdotRace: '레이스',
      vdotTime: '시간',
    },
    de: {
      title: 'Plan konfigurieren',
      raceDistance: 'Renndistanz',
      raceTime: 'Aktuelle Rennzeit',
      customDistance: 'Eigene Distanz',
      customDistanceUnit: 'Einheit der eigenen Distanz',
      hint: 'Nutze ein aktuelles Rennen. 5K oder 10K geben meist die genauesten Paces.',
      hours: 'Wöchentliche Trainingsstunden',
      hoursHint: 'Nächster Plan:',
      unitLabel: 'Einheit',
      previewTitle: 'Pace-Vorschau',
      keySessions: 'Deine Schlüsseleinheiten',
      submit: 'Plan generieren',
      updatePlan: 'Plan aktualisieren',
      cancel: 'Abbrechen',
      rep3: '3-min-Intervalle',
      rep6: '6-min-Intervalle',
      rep10: '10-min-Intervalle',
      easyLabel: 'Lockeres Tempo',
      targetRaceLabel: 'Zielrennen (optional)',
      targetRaceDateLabel: 'Datum des Zielrennens',
      targetRaceHint: 'Fügt einen Countdown und datierte Taper-Wochen hinzu.',
      marathonDateHint: 'Erstellt einen 15-Wochen-Marathon-Aufbauplan.',
      vdotTraining: 'Training',
      vdotEquivalent: 'Äquivalent',
      vdotType: 'Typ',
      vdotEasy: 'Locker',
      vdotMarathon: 'Marathon',
      vdotThreshold: 'Schwelle',
      vdotInterval: 'Intervall',
      vdotRepetition: 'Wiederholung',
      vdotRace: 'Rennen',
      vdotTime: 'Zeit',
    },
    fr: {
      title: 'Configure ton plan',
      raceDistance: 'Distance de course',
      raceTime: 'Temps de course récent',
      customDistance: 'Distance personnalisée',
      customDistanceUnit: 'Unité de distance personnalisée',
      hint: 'Utilise une course récente. Le 5K ou 10K donne souvent les allures les plus précises.',
      hours: "Heures d'entraînement / semaine",
      hoursHint: 'Plan le plus proche :',
      unitLabel: 'Unité',
      previewTitle: 'Aperçu des allures',
      keySessions: 'Tes séances clés',
      submit: 'Générer le plan',
      updatePlan: 'Mettre à jour',
      cancel: 'Annuler',
      rep3: 'Répét. 3 min',
      rep6: 'Répét. 6 min',
      rep10: 'Répét. 10 min',
      easyLabel: 'Allure facile',
      targetRaceLabel: 'Course objectif (optionnel)',
      targetRaceDateLabel: 'Date de la course objectif',
      targetRaceHint:
        "Ajoute un compte à rebours et une semaine d'affûtage datée.",
      marathonDateHint: 'Génère un plan marathon de 15 semaines.',
      vdotTraining: 'Entraînement',
      vdotEquivalent: 'Équivalent',
      vdotType: 'Type',
      vdotEasy: 'Facile',
      vdotMarathon: 'Marathon',
      vdotThreshold: 'Seuil',
      vdotInterval: 'Intervalle',
      vdotRepetition: 'Répétition',
      vdotRace: 'Course',
      vdotTime: 'Temps',
    },
  }[locale];

  return (
    <div className={compact ? 'tf tf--compact' : 'tf'}>
      <form onSubmit={handleSubmit} onFocusCapture={trackFormStart} noValidate>
        {/* Race Result */}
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

        <div className={compact ? 'tf-row' : undefined}>
          {/* Weekly Hours */}
          <div className="form-group" style={{ marginTop: 'var(--space-6)' }}>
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

          {/* Target race (optional) */}
          <div className="form-group" style={{ marginTop: 'var(--space-6)' }}>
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
            <p className="form-hint tf-hours-hint">
              {targetRace === 'marathon'
                ? T.marathonDateHint
                : T.targetRaceHint}
            </p>
          </div>
        </div>
        {!compact && (
          <>
            {/* Unit */}
            <div className="form-group" style={{ marginTop: 'var(--space-4)' }}>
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
                    onClick={() => setUnit(u)}
                  >
                    {u === 'km' ? 'km' : 'mi'}
                  </button>
                ))}
              </div>
            </div>

            {/* VDOT Preview */}
            {vdotPreview && (
              <div className="tf-vdot" aria-live="polite">
                <div className="tf-vdot-header">
                  <div className="tf-vdot-badge">
                    <span className="tf-vdot-num">{vdotPreview.vdot}</span>
                    <span className="tf-vdot-badge-label">VDOT</span>
                  </div>
                  <div
                    className="tf-vdot-tabs"
                    role="tablist"
                    aria-label="VDOT"
                  >
                    {VDOT_TABS.map((tabKey, index) => {
                      const isActive = vdotTab === tabKey;
                      const label =
                        tabKey === 'training'
                          ? T.vdotTraining
                          : T.vdotEquivalent;
                      return (
                        <button
                          key={tabKey}
                          ref={(el) => {
                            vdotTabRefs.current[tabKey] = el;
                          }}
                          {...tabProps(vdotTabIdPrefix, tabKey, vdotTab)}
                          type="button"
                          className={`tf-vdot-tab ${isActive ? 'is-active' : ''}`}
                          onClick={() => setVdotTab(tabKey)}
                          onKeyDown={(e) => handleVdotTabKeyDown(e, index)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div {...panelProps(vdotTabIdPrefix, 'training', vdotTab)}>
                  <table className="tf-vdot-table">
                    <thead>
                      <tr>
                        <th>{T.vdotType}</th>
                        <th>{unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="tf-vdot-zone-easy">
                        <td>{T.vdotEasy}</td>
                        <td className="tf-vdot-pace">
                          {formatPace(vdotPreview.paces.easy.min, unit)} ~{' '}
                          {formatPace(vdotPreview.paces.easy.max, unit)}
                        </td>
                      </tr>
                      <tr>
                        <td>{T.vdotMarathon}</td>
                        <td className="tf-vdot-pace tf-vdot-pace-neutral">
                          {formatPace(vdotPreview.paces.marathon, unit)}
                        </td>
                      </tr>
                      <tr className="tf-vdot-zone-threshold">
                        <td>{T.vdotThreshold}</td>
                        <td className="tf-vdot-pace">
                          {formatPace(vdotPreview.paces.threshold, unit)}
                        </td>
                      </tr>
                      <tr className="tf-vdot-zone-interval">
                        <td>{T.vdotInterval}</td>
                        <td className="tf-vdot-pace">
                          {formatPace(vdotPreview.paces.interval, unit)}
                        </td>
                      </tr>
                      <tr className="tf-vdot-zone-interval">
                        <td>{T.vdotRepetition}</td>
                        <td className="tf-vdot-pace">
                          {formatPace(vdotPreview.paces.repetition, unit)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div {...panelProps(vdotTabIdPrefix, 'equivalent', vdotTab)}>
                  <table className="tf-vdot-table">
                    <thead>
                      <tr>
                        <th>{T.vdotRace}</th>
                        <th>{T.vdotTime}</th>
                        <th>{unitLabel}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vdotPreview.raceEquivalents.map(
                        ({ label, secs, paceKm }) => (
                          <tr key={label}>
                            <td>{label}</td>
                            <td className="tf-vdot-mono">{formatTime(secs)}</td>
                            <td className="tf-vdot-mono">
                              {formatPace(paceKm, unit)}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Pace Preview */}
            {preview && (
              <div className="tf-preview" aria-live="polite">
                <p className="tf-preview-title">{T.previewTitle}</p>
                <div className="tf-preview-grid">
                  <PaceRow
                    label={T.rep3}
                    value={preview.rep3}
                    unit={unitLabel}
                    color="var(--color-threshold)"
                  />
                  <PaceRow
                    label={T.rep6}
                    value={preview.rep6}
                    unit={unitLabel}
                    color="var(--color-threshold)"
                  />
                  <PaceRow
                    label={T.rep10}
                    value={preview.rep10}
                    unit={unitLabel}
                    color="var(--color-threshold)"
                  />
                  <PaceRow
                    label={T.easyLabel}
                    value={preview.easy}
                    unit={unitLabel}
                    color="var(--color-easy)"
                  />
                </div>
                <div className="tf-session-preview">
                  <p className="tf-preview-title tf-session-title">
                    {T.keySessions}
                  </p>
                  <div className="tf-session-grid">
                    {sessionPreview.map((session) => (
                      <div className="tf-session-card" key={session.day}>
                        <span className="tf-session-day">{session.day}</span>
                        <strong>{session.title}</strong>
                        <span>{session.detail}</span>
                        <em>
                          {session.pace} {unitLabel}
                        </em>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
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

      <style>{`
        @keyframes tf-preview-in {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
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
        }
        .tf-hours-input-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          align-self: flex-start;
        }
        .tf-hours-input {
          width: 120px;
          padding-right: var(--space-10);
          font-family: var(--font-mono);
          font-weight: var(--font-semibold);
        }
        .tf-hours-unit {
          position: absolute;
          right: var(--space-3);
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          pointer-events: none;
        }
        .tf-hours-hint {
          margin-top: var(--space-2);
          font-size: var(--text-sm);
          color: var(--color-text-muted);
        }
        .tf-hours-hint strong {
          color: var(--ink);
          font-weight: var(--font-semibold);
        }
        .tf-target-race-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-3);
        }
        .tf-target-race-pills {
          flex-wrap: wrap;
        }
        .tf-target-race-btn {
          min-width: auto;
          padding: var(--space-2) var(--space-3);
          white-space: nowrap;
        }
        .tf-date-input {
          max-width: 200px;
          font-family: var(--font-mono);
        }
        .tf-custom-unit {
          margin-top: var(--space-3);
        }
        .tf-preview {
          margin-top: var(--space-6);
          padding: var(--space-4);
          background: var(--color-bg-glass);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          animation: tf-preview-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .tf-preview-title {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          margin-bottom: var(--space-3);
        }
        .tf-preview-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--space-3);
        }
        .tf-pace-row {
          min-height: 5.25rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: var(--space-2);
          padding: var(--space-3);
          background: rgba(13, 34, 54, 0.05);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          transition:
            border-color var(--transition-fast),
            transform var(--transition-fast),
            background var(--transition-fast);
        }
        .tf-pace-row:hover {
          background: rgba(13, 34, 54, 0.072);
          border-color: var(--color-border-accent);
          transform: translateY(-2px);
        }
        .tf-pace-label {
          font-size: var(--text-sm);
          color: var(--color-text-secondary);
        }
        .tf-pace-value {
          font-family: var(--font-mono);
          font-size: var(--text-xl);
          font-weight: var(--font-bold);
          animation: tf-preview-in 0.22s ease both;
        }
        .tf-pace-unit {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
          margin-left: var(--space-1);
        }
        .tf-session-preview {
          margin-top: var(--space-5);
          padding-top: var(--space-4);
          border-top: 1px solid var(--color-border);
        }
        .tf-session-title {
          margin-bottom: var(--space-3);
        }
        .tf-session-grid {
          display: grid;
          gap: var(--space-2);
        }
        .tf-session-card {
          display: grid;
          grid-template-columns: 5.25rem 1fr auto;
          gap: var(--space-2);
          align-items: center;
          padding: var(--space-3);
          background: rgba(181, 101, 13, 0.08);
          border: 1px solid rgba(181, 101, 13, 0.18);
          border-radius: var(--radius-md);
          font-size: var(--text-sm);
        }
        .tf-session-day {
          color: var(--color-text-muted);
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
        }
        .tf-session-card strong {
          color: var(--color-text-primary);
        }
        .tf-session-card span:not(.tf-session-day) {
          display: none;
          color: var(--color-text-muted);
        }
        .tf-session-card em {
          color: var(--color-threshold);
          font-family: var(--font-mono);
          font-style: normal;
          font-weight: var(--font-bold);
          white-space: nowrap;
        }
        /* ── VDOT preview ─────────────────────────────────────── */
        .tf-vdot {
          margin-top: var(--space-6);
          background: var(--color-bg-glass);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          overflow: hidden;
          animation: tf-preview-in 0.28s cubic-bezier(0.22,1,0.36,1) both;
        }
        .tf-vdot-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: var(--space-3) var(--space-4);
          border-bottom: 1px solid var(--color-border);
          background: rgba(13, 34, 54, 0.022);
        }
        .tf-vdot-badge {
          display: flex;
          align-items: baseline;
          gap: var(--space-2);
        }
        .tf-vdot-num {
          font-family: var(--font-display);
          font-size: var(--text-3xl);
          font-weight: 500;
          color: var(--ink);
          line-height: 1;
        }
        .tf-vdot-badge-label {
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
          color: var(--color-text-muted);
        }
        .tf-vdot-tabs {
          display: flex;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          overflow: hidden;
        }
        .tf-vdot-tab {
          padding: var(--space-1) var(--space-4);
          font-size: var(--text-xs);
          font-weight: var(--font-bold);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          cursor: pointer;
          transition: all var(--transition-fast);
        }
        .tf-vdot-tab.is-active {
          background: var(--ink);
          color: var(--color-on-accent);
        }
        .tf-vdot-table {
          width: 100%;
          border-collapse: collapse;
          font-size: var(--text-sm);
        }
        .tf-vdot-table thead tr {
          background: rgba(13, 34, 54, 0.028);
        }
        .tf-vdot-table th {
          padding: var(--space-2) var(--space-4);
          text-align: left;
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-muted);
          border-bottom: 1px solid var(--color-border);
        }
        .tf-vdot-table td {
          padding: var(--space-2) var(--space-4);
          border-bottom: 1px solid rgba(13, 34, 54, 0.039);
          color: var(--color-text-secondary);
          font-weight: var(--font-semibold);
          transition: background var(--transition-fast);
        }
        .tf-vdot-table tr:last-child td { border-bottom: none; }
        .tf-vdot-table tr:hover td {
          background: rgba(13, 34, 54, 0.033);
        }
        .tf-vdot-pace,
        .tf-vdot-mono {
          font-family: var(--font-mono);
          font-weight: var(--font-bold);
          color: var(--color-text-primary);
        }
        .tf-vdot-pace-neutral { color: var(--color-text-secondary) !important; }
        /* Zone row backgrounds + pace colors */
        .tf-vdot-zone-easy td { background: rgba(46, 107, 90, 0.045); }
        .tf-vdot-zone-easy .tf-vdot-pace { color: var(--color-easy); }
        .tf-vdot-zone-threshold td { background: rgba(181, 101, 13, 0.045); }
        .tf-vdot-zone-threshold .tf-vdot-pace { color: var(--color-threshold); }
        .tf-vdot-zone-interval td { background: rgba(200, 16, 46, 0.045); }
        .tf-vdot-zone-interval .tf-vdot-pace { color: var(--color-accent-primary); }
        @media (max-width: 560px) {
          .tf-row,
          .tf-preview-grid {
            grid-template-columns: 1fr;
          }
          .tf-session-card {
            grid-template-columns: 1fr;
            align-items: start;
          }
          .tf-session-card span:not(.tf-session-day) {
            display: block;
          }
        }
      `}</style>
    </div>
  );
}

function PaceRow({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: string;
  unit: string;
  color: string;
}) {
  return (
    <div className="tf-pace-row">
      <span className="tf-pace-label">{label}</span>
      <span>
        <span className="tf-pace-value" style={{ color }} key={value}>
          {value}
        </span>
        <span className="tf-pace-unit">{unit}</span>
      </span>
    </div>
  );
}
