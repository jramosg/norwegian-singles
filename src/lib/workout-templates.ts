import type {
  Locale,
  SubTPaceColumn,
  SubTSessionOverride,
  TrainingPaces,
  Unit,
  WorkoutSettings,
} from '../types';
import type { Block, Segment, Workout } from './custom-workouts';
import { formatDistanceForUnit } from './workout-export';

export type TemplateCategory =
  | 'subTShort'
  | 'subTMedium'
  | 'subTLong'
  | 'xSession'
  | 'vo2max'
  | 'hills'
  | 'fartlek'
  | 'progression';

export interface SubTTemplate {
  id: string;
  category: 'subTShort' | 'subTMedium' | 'subTLong';
  mode: 'time' | 'distance';
  reps: number;
  repDurationMin?: number;
  repDistanceM?: number;
  paceColumn: SubTPaceColumn;
  recoverySeconds: number;
}

export interface CuratedWorkoutTemplate {
  id: string;
  category: TemplateCategory;
  name: Record<Locale, string>;
  purpose: Record<Locale, string>;
  effort: Record<Locale, string>;
  /** Present when this template can also apply directly as a Sub-T card override. */
  subTOverride?: SubTSessionOverride;
  build: (
    paces: TrainingPaces,
    unit: Unit,
    settings?: WorkoutSettings,
  ) => Workout;
}

/**
 * Curated Sub-T structures grouped by rep family (time and distance).
 * Used inside the inline Sub-T card template picker and inside the Workout
 * Builder's built-in library so presets live in one place.
 */
export const SUB_T_TEMPLATES: readonly SubTTemplate[] = [
  // Short Sub-T (time)
  {
    id: 'subt-7x3',
    category: 'subTShort',
    mode: 'time',
    reps: 7,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-8x3',
    category: 'subTShort',
    mode: 'time',
    reps: 8,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-9x3',
    category: 'subTShort',
    mode: 'time',
    reps: 9,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x3',
    category: 'subTShort',
    mode: 'time',
    reps: 10,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-11x3',
    category: 'subTShort',
    mode: 'time',
    reps: 11,
    repDurationMin: 3,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-8x4',
    category: 'subTShort',
    mode: 'time',
    reps: 8,
    repDurationMin: 4,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x4',
    category: 'subTShort',
    mode: 'time',
    reps: 10,
    repDurationMin: 4,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },

  // Medium Sub-T (time)
  {
    id: 'subt-4x5',
    category: 'subTMedium',
    mode: 'time',
    reps: 4,
    repDurationMin: 5,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x6',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 6,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x7',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 7,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-6x6',
    category: 'subTMedium',
    mode: 'time',
    reps: 6,
    repDurationMin: 6,
    paceColumn: 'rep6min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-5x8',
    category: 'subTMedium',
    mode: 'time',
    reps: 5,
    repDurationMin: 8,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-6x8',
    category: 'subTMedium',
    mode: 'time',
    reps: 6,
    repDurationMin: 8,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },

  // Long Sub-T (time)
  {
    id: 'subt-2x10',
    category: 'subTLong',
    mode: 'time',
    reps: 2,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x10',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x11',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 11,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-3x12',
    category: 'subTLong',
    mode: 'time',
    reps: 3,
    repDurationMin: 12,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-4x10',
    category: 'subTLong',
    mode: 'time',
    reps: 4,
    repDurationMin: 10,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },

  // Distance Sub-T
  {
    id: 'subt-8x1k',
    category: 'subTShort',
    mode: 'distance',
    reps: 8,
    repDistanceM: 1000,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-10x1k',
    category: 'subTShort',
    mode: 'distance',
    reps: 10,
    repDistanceM: 1000,
    paceColumn: 'rep3min',
    recoverySeconds: 60,
  },
  {
    id: 'subt-4x2k',
    category: 'subTMedium',
    mode: 'distance',
    reps: 4,
    repDistanceM: 2000,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-5x2k',
    category: 'subTMedium',
    mode: 'distance',
    reps: 5,
    repDistanceM: 2000,
    paceColumn: 'rep6min',
    recoverySeconds: 75,
  },
  {
    id: 'subt-3x3k',
    category: 'subTLong',
    mode: 'distance',
    reps: 3,
    repDistanceM: 3000,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
  {
    id: 'subt-4x3k',
    category: 'subTLong',
    mode: 'distance',
    reps: 4,
    repDistanceM: 3000,
    paceColumn: 'rep10min',
    recoverySeconds: 90,
  },
];

export function subTTemplateToOverride(t: SubTTemplate): SubTSessionOverride {
  return t.mode === 'distance'
    ? {
        kind: 'subT',
        reps: t.reps,
        repDistanceM: t.repDistanceM!,
        paceColumn: t.paceColumn,
        recoverySeconds: t.recoverySeconds,
      }
    : {
        kind: 'subT',
        reps: t.reps,
        repDurationMin: t.repDurationMin!,
        paceColumn: t.paceColumn,
        recoverySeconds: t.recoverySeconds,
      };
}

function defaultWuCd(
  paces: TrainingPaces,
  settings?: WorkoutSettings,
  fallbackWu = 10,
  fallbackCd = 10,
): { warmup: number; cooldown: number } {
  const resolve = (
    step: WorkoutSettings['warmup'],
    fallback: number,
  ): number => {
    if (!step) return fallback;
    const min =
      'minutes' in step
        ? step.minutes
        : Math.round(((step.meters / 1000) * paces.easy) / 60);
    return Math.max(0, Math.min(90, min));
  };
  return {
    warmup: resolve(settings?.warmup, fallbackWu),
    cooldown: resolve(settings?.cooldown, fallbackCd),
  };
}

function subTBuilderEntry(
  t: SubTTemplate,
  purpose: Record<Locale, string>,
  effort: Record<Locale, string>,
): CuratedWorkoutTemplate {
  const override = subTTemplateToOverride(t);
  const label =
    t.mode === 'distance'
      ? `Sub-T ${t.reps} × ${t.repDistanceM} m`
      : `Sub-T ${t.reps} × ${t.repDurationMin} min`;
  return {
    id: t.id,
    category: t.category,
    name: {
      en: label,
      es: label,
      de: label,
      fr: label,
      it: label,
      'pt-BR': label,
      ko: label,
    },
    purpose,
    effort,
    subTOverride: override,
    build(paces, unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 10, 10);
      const pace = paces[t.paceColumn];
      const rec: Segment = {
        kind: 'recovery',
        amount: t.recoverySeconds,
        measure: 's',
        pace: paces.easy,
      };
      const name =
        t.mode === 'distance'
          ? `Sub-T ${t.reps} × ${formatDistanceForUnit(t.repDistanceM!, unit)}`
          : `Sub-T ${t.reps} × ${t.repDurationMin} min`;
      const work: Segment =
        t.mode === 'distance'
          ? { kind: 'work', amount: t.repDistanceM!, measure: 'm', pace }
          : { kind: 'work', amount: t.repDurationMin!, measure: 'min', pace };
      return {
        name: name.slice(0, 60),
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: t.reps,
            steps: [work, rec],
            gap: { ...rec, amount: 120 },
          },
        ],
      };
    },
  };
}

const SHORT_PURPOSE: Record<Locale, string> = {
  en: 'Short sub-threshold cruise repeats',
  es: 'Repeticiones cortas de subumbral',
  de: 'Kurze Sub-Threshold-Intervalle',
  fr: 'Répétitions courtes sous le seuil',
  it: 'Ripetute brevi sotto soglia',
  'pt-BR': 'Repetições curtas em sub-limiar',
  ko: '짧은 서브-역치 반복',
};

const MEDIUM_PURPOSE: Record<Locale, string> = {
  en: 'Medium sub-threshold rhythm block',
  es: 'Bloque medio de subumbral',
  de: 'Mittlere Sub-Threshold-Intervalle',
  fr: 'Bloc moyen sous le seuil',
  it: 'Blocco medio sotto soglia',
  'pt-BR': 'Bloco médio em sub-limiar',
  ko: '중간 서브-역치 블록',
};

const LONG_PURPOSE: Record<Locale, string> = {
  en: 'Long sustained sub-threshold repeats',
  es: 'Series largas sostenidas de subumbral',
  de: 'Lange Sub-Threshold-Intervalle',
  fr: 'Séries longues sous le seuil',
  it: 'Serie lunghe sotto soglia',
  'pt-BR': 'Séries longas em sub-limiar',
  ko: '긴 서브-역치 반복',
};

const SUBT_EFFORT: Record<Locale, string> = {
  en: 'Controlled sub-threshold',
  es: 'Subumbral controlado',
  de: 'Kontrolliert unter der Schwelle',
  fr: 'Sous le seuil, contrôlé',
  it: 'Sotto soglia controllato',
  'pt-BR': 'Sub-limiar controlado',
  ko: '통제된 서브-역치',
};

/**
 * Full curated running workout library (#177) for the standalone Workout Builder
 * and dated replacement modal. Kept separate from the user's personal saved
 * workouts; selecting any template opens or applies an editable copy.
 */
export const CURATED_WORKOUT_TEMPLATES: readonly CuratedWorkoutTemplate[] = [
  subTBuilderEntry(SUB_T_TEMPLATES[3], SHORT_PURPOSE, SUBT_EFFORT), // 10x3 min
  subTBuilderEntry(SUB_T_TEMPLATES[8], MEDIUM_PURPOSE, SUBT_EFFORT), // 5x6 min
  subTBuilderEntry(SUB_T_TEMPLATES[14], LONG_PURPOSE, SUBT_EFFORT), // 3x10 min
  subTBuilderEntry(SUB_T_TEMPLATES[15], LONG_PURPOSE, SUBT_EFFORT), // 3x11 min
  subTBuilderEntry(SUB_T_TEMPLATES[19], SHORT_PURPOSE, SUBT_EFFORT), // 10x1000 m
  subTBuilderEntry(SUB_T_TEMPLATES[21], MEDIUM_PURPOSE, SUBT_EFFORT), // 5x2000 m
  subTBuilderEntry(SUB_T_TEMPLATES[22], LONG_PURPOSE, SUBT_EFFORT), // 3x3000 m
  {
    id: 'curated-45-15',
    category: 'xSession',
    name: {
      en: 'X session · 20 × 45/15',
      es: 'Sesión X · 20 × 45/15',
      de: 'X-Einheit · 20 × 45/15',
      fr: 'Séance X · 20 × 45/15',
      it: 'Sessione X · 20 × 45/15',
      'pt-BR': 'Sessão X · 20 × 45/15',
      ko: 'X 세션 · 20 × 45/15',
    },
    purpose: {
      en: 'Short fast turnover with 15 s float recovery',
      es: 'Frecuencia rápida corta con 15 s de recuperación activa',
      de: 'Kurze schnelle Wiederholungen mit 15 s Trabpause',
      fr: 'Répétitions rapides courtes avec 15 s de récupération active',
      it: 'Ripetute brevi veloci con 15 s di recupero attivo',
      'pt-BR': 'Tiros curtos rápidos com 15 s de recuperação ativa',
      ko: '15초 회복의 짧은 고속 반복',
    },
    effort: {
      en: 'Progressive 10K to 5K pace',
      es: 'Progresivo de ritmo 10K a 5K',
      de: 'Steigernd von 10K- zu 5K-Pace',
      fr: 'Progressif allure 10K vers 5K',
      it: 'Progressivo da ritmo 10K a 5K',
      'pt-BR': 'Progressivo de ritmo 10K para 5K',
      ko: '10K에서 5K 페이스로 점진 가속',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 15, 10);
      const fiveKPace = paces.fiveKSeconds / 5;
      const tenKPace = Math.round(fiveKPace * 1.045);
      const rec: Segment = {
        kind: 'recovery',
        amount: 15,
        measure: 's',
        pace: paces.easy,
      };
      const block: Block = {
        sets: 1,
        reps: 20,
        gap: { ...rec, amount: 120 },
        steps: [
          {
            kind: 'work',
            amount: 45,
            measure: 's',
            pace: tenKPace,
            endPace: Math.round(fiveKPace),
          },
          rec,
        ],
      };
      return { name: 'X · 20 × 45/15', warmup, cooldown, blocks: [block] };
    },
  },
  {
    id: 'curated-vo2-5x1000',
    category: 'vo2max',
    name: {
      en: 'VO2max · 5 × 1000 m',
      es: 'VO2max · 5 × 1000 m',
      de: 'VO2max · 5 × 1000 m',
      fr: 'VO2max · 5 × 1000 m',
      it: 'VO2max · 5 × 1000 m',
      'pt-BR': 'VO2max · 5 × 1000 m',
      ko: 'VO2max · 5 × 1000 m',
    },
    purpose: {
      en: 'Race-specific 5K aerobic power intervals',
      es: 'Intervalos de potencia aeróbica a ritmo de 5K',
      de: 'Aerobe Leistungsintervalle im 5K-Tempo',
      fr: 'Intervalles de puissance aérobie à allure 5K',
      it: 'Intervalli di potenza aerobica a ritmo 5K',
      'pt-BR': 'Intervalos de potência aeróbica no ritmo de 5K',
      ko: '5K 페이스 유산소 파워 인터벌',
    },
    effort: {
      en: '5K race pace · 2 min recovery',
      es: 'Ritmo de 5K · 2 min de recuperación',
      de: '5K-Renntempo · 2 Min Pause',
      fr: 'Allure 5K · 2 min de récupération',
      it: 'Ritmo 5K · 2 min di recupero',
      'pt-BR': 'Ritmo de 5K · 2 min de recuperação',
      ko: '5K 레이스 페이스 · 2분 회복',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 15, 10);
      const fiveKPace = Math.round(paces.fiveKSeconds / 5);
      const rec: Segment = {
        kind: 'recovery',
        amount: 2,
        measure: 'min',
        pace: paces.easy,
      };
      return {
        name: 'VO2max · 5 × 1000 m',
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: 5,
            gap: rec,
            steps: [
              { kind: 'work', amount: 1000, measure: 'm', pace: fiveKPace },
              rec,
            ],
          },
        ],
      };
    },
  },
  {
    id: 'curated-hills-10x45s',
    category: 'hills',
    name: {
      en: 'Hill reps · 10 × 45 s',
      es: 'Cuestas · 10 × 45 s',
      de: 'Bergsprints · 10 × 45 s',
      fr: 'Côtes · 10 × 45 s',
      it: 'Salite · 10 × 45 s',
      'pt-BR': 'Subidas · 10 × 45 s',
      ko: '언덕 반복 · 10 × 45초',
    },
    purpose: {
      en: 'Running economy and strength on a steady uphill',
      es: 'Economía de carrera y fuerza en subida constante',
      de: 'Laufökonomie und Kraft an einer gleichmäßigen Steigung',
      fr: 'Économie de course et force en montée régulière',
      it: 'Economia di corsa e forza su salita costante',
      'pt-BR': 'Economia de corrida e força em subida constante',
      ko: '완만한 오르막 근력 및 달리기 경제성',
    },
    effort: {
      en: '5K effort uphill · 90 s jog down',
      es: 'Esfuerzo de 5K en subida · 90 s bajada suave',
      de: '5K-Anstrengung bergauf · 90 s locker bergab',
      fr: 'Effort 5K en montée · 90 s descente souple',
      it: 'Sforzo 5K in salita · 90 s discesa facile',
      'pt-BR': 'Esforço de 5K na subida · 90 s descida leve',
      ko: '5K 강도 오르막 · 90초 내리막 조깅',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 15, 10);
      const fiveKPace = Math.round(paces.fiveKSeconds / 5);
      const rec: Segment = {
        kind: 'recovery',
        amount: 90,
        measure: 's',
        pace: paces.easy,
      };
      return {
        name: 'Hills · 10 × 45 s',
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: 10,
            gap: { ...rec, amount: 120 },
            steps: [
              { kind: 'work', amount: 45, measure: 's', pace: fiveKPace },
              rec,
            ],
          },
        ],
      };
    },
  },
  {
    id: 'curated-fartlek-10x2-1',
    category: 'fartlek',
    name: {
      en: 'Fartlek · 10 × (2 min / 1 min)',
      es: 'Fartlek · 10 × (2 min / 1 min)',
      de: 'Fartlek · 10 × (2 Min / 1 Min)',
      fr: 'Fartlek · 10 × (2 min / 1 min)',
      it: 'Fartlek · 10 × (2 min / 1 min)',
      'pt-BR': 'Fartlek · 10 × (2 min / 1 min)',
      ko: '파틀렉 · 10 × (2분 / 1분)',
    },
    purpose: {
      en: 'Alternating rhythm changes on rolling terrain',
      es: 'Cambios de ritmo alternos en terreno variado',
      de: 'Rhythmuswechsel auf wechselndem Profil',
      fr: 'Changements de rythme sur terrain vallonné',
      it: 'Variazioni di ritmo su percorso ondulato',
      'pt-BR': 'Mudanças de ritmo em terreno variado',
      ko: '기복 있는 코스에서의 리듬 변화주',
    },
    effort: {
      en: 'Short Sub-T / easy float',
      es: 'Subumbral corto / trote suave',
      de: 'Kurzes Sub-T / lockeres Traben',
      fr: 'Sous-seuil court / trot souple',
      it: 'Sotto soglia breve / corsa facile',
      'pt-BR': 'Sub-limiar curto / trote leve',
      ko: '짧은 서브-역치 / 가벼운 조깅',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 10, 10);
      const rec: Segment = {
        kind: 'recovery',
        amount: 1,
        measure: 'min',
        pace: paces.easy,
      };
      return {
        name: 'Fartlek · 10 × 2/1 min',
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: 10,
            gap: { ...rec, amount: 2 },
            steps: [
              { kind: 'work', amount: 2, measure: 'min', pace: paces.rep3min },
              rec,
            ],
          },
        ],
      };
    },
  },
  {
    id: 'curated-progression-40',
    category: 'progression',
    name: {
      en: 'Progression · 4 × 10 min',
      es: 'Progresivo · 4 × 10 min',
      de: 'Steigerungslauf · 4 × 10 Min',
      fr: 'Progressif · 4 × 10 min',
      it: 'Progressivo · 4 × 10 min',
      'pt-BR': 'Progressivo · 4 × 10 min',
      ko: '빌드업 · 4 × 10분',
    },
    purpose: {
      en: 'Continuous finish-fast run from easy to marathon pace',
      es: 'Rodaje continuo de ritmo fácil a ritmo de maratón',
      de: 'Kontinuierlicher Lauf von locker bis Marathontempo',
      fr: 'Course continue de facile à allure marathon',
      it: 'Corsa continua da facile a ritmo maratona',
      'pt-BR': 'Corrida contínua do leve ao ritmo de maratona',
      ko: '이지 페이스에서 마라톤 페이스로 빌드업',
    },
    effort: {
      en: 'Easy to marathon pace',
      es: 'De fácil a ritmo de maratón',
      de: 'Von locker bis Marathontempo',
      fr: 'De facile à allure marathon',
      it: 'Da facile a ritmo maratona',
      'pt-BR': 'Do leve ao ritmo de maratona',
      ko: '이지에서 마라톤 페이스',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 10, 5);
      return {
        name: 'Progression · 4 × 10 min',
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: 4,
            gap: {
              kind: 'recovery',
              amount: 0,
              measure: 's',
              pace: paces.easy,
            },
            steps: [
              {
                kind: 'work',
                amount: 10,
                measure: 'min',
                pace: paces.easy,
                endPace: paces.marathonPace,
              },
            ],
          },
        ],
      };
    },
  },
  {
    id: 'curated-mixed-subt',
    category: 'subTMedium',
    name: {
      en: 'Mixed Sub-T · 2 × 2 km + 4 × 1 km',
      es: 'Sub-T mixto · 2 × 2 km + 4 × 1 km',
      de: 'Gemischtes Sub-T · 2 × 2 km + 4 × 1 km',
      fr: 'Sub-T mixte · 2 × 2 km + 4 × 1 km',
      it: 'Sub-T misto · 2 × 2 km + 4 × 1 km',
      'pt-BR': 'Sub-T misto · 2 × 2 km + 4 × 1 km',
      ko: '혼합 서브-T · 2 × 2 km + 4 × 1 km',
    },
    purpose: {
      en: 'Two distance blocks shifting from medium to short Sub-T',
      es: 'Dos bloques de distancia pasando de Sub-T medio a corto',
      de: 'Zwei Distanzblöcke von mittlerem zu kurzem Sub-T',
      fr: 'Deux blocs de distance du Sub-T moyen au court',
      it: 'Due blocchi di distanza da Sub-T medio a breve',
      'pt-BR': 'Dois blocos de distância do Sub-T médio ao curto',
      ko: '중간에서 짧은 서브-T로 이어지는 혼합 블록',
    },
    effort: {
      en: 'Controlled sub-threshold',
      es: 'Subumbral controlado',
      de: 'Kontrolliert unter der Schwelle',
      fr: 'Sous le seuil, contrôlé',
      it: 'Sotto soglia controllato',
      'pt-BR': 'Sub-limiar controlado',
      ko: '통제된 서브-역치',
    },
    build(paces, _unit, settings) {
      const { warmup, cooldown } = defaultWuCd(paces, settings, 10, 10);
      const rec75: Segment = {
        kind: 'recovery',
        amount: 75,
        measure: 's',
        pace: paces.easy,
      };
      const rec60: Segment = {
        kind: 'recovery',
        amount: 60,
        measure: 's',
        pace: paces.easy,
      };
      return {
        name: 'Mixed Sub-T · 2×2k + 4×1k',
        warmup,
        cooldown,
        blocks: [
          {
            sets: 1,
            reps: 2,
            gap: { ...rec75, amount: 120 },
            steps: [
              { kind: 'work', amount: 2000, measure: 'm', pace: paces.rep6min },
              rec75,
            ],
          },
          {
            sets: 1,
            reps: 4,
            gap: { ...rec60, amount: 120 },
            steps: [
              { kind: 'work', amount: 1000, measure: 'm', pace: paces.rep3min },
              rec60,
            ],
          },
        ],
      };
    },
  },
];
