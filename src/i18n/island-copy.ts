/**
 * Server-side single-locale copy builders for Astro React islands.
 *
 * Call these functions in Astro frontmatter (or server-side unit tests) and pass
 * the resulting compact, JSON-serializable object as a `copy` prop to React islands.
 * Client components MUST NOT import this module.
 */

import type { Locale, RaceDistance } from '../types';
import type { DayOfWeek } from '../lib/training-plans';
import { defaultLocale, locales, t, type TranslationKey } from './ui';
import { getTrainingFormErrorCopy } from './training-form-errors';
import { getMarathonBuildClientCopy } from './marathon-build';
import { workoutText } from './workouts';
import { builderText } from './builder';
import { vdotCopy } from './vdot-page';
import { sessionOverrideText } from './session-overrides';
import {
  PLAN_VIEWER_UI_KEYS,
  WORKOUT_BUILDER_UI_KEYS,
  WORKOUT_EXPORT_UI_KEYS,
  type BuilderCopy,
  type LivePreviewCopy,
  type LivePreviewLabels,
  type PaceModelCopy,
  type PlanErrorBoundaryCopy,
  type PlanViewerCopy,
  type PlanViewerRecoveryCopy,
  type PlanViewerTextCopy,
  type PlanViewerUiKey,
  type SessionOverrideCopy,
  type ShareCardCopy,
  type TrainingFormCopy,
  type TrainingFormLabels,
  type TrainingFormRaceOption,
  type TrueLabsCopy,
  type WorkoutBuilderCopy,
  type WorkoutBuilderUiKey,
  type WorkoutBuilderVdotCopy,
  type WorkoutExportCopy,
  type WorkoutExportUiKey,
  type WorkoutTextCopy,
} from './island-copy-client';

function resolveLocale(locale: Locale): Locale {
  return (locales as readonly string[]).includes(locale)
    ? locale
    : defaultLocale;
}

function pickUiKeys<K extends TranslationKey>(
  locale: Locale,
  keys: readonly K[],
): Record<K, string> {
  const loc = resolveLocale(locale);
  const result = {} as Record<K, string>;
  for (const key of keys) {
    result[key] = t(loc, key);
  }
  return result;
}

const TRUE_LABS_COPY: Record<Locale, TrueLabsCopy> = {
  en: {
    title:
      'Two free Garmin apps from TrueLabs, the developer of Norwegian Singles',
    hrv: "Track your morning heart rate variability (HRV) against your usual range. Together with how you feel, the trend helps you judge how well you're recovering between NSM sub-threshold sessions. Measure on your Garmin with a chest strap, phone-free. You can also import past readings.",
    recovery: 'Track recovery between sessions',
    easy: 'Keep easy runs easy',
    more: 'How they fit your NSM week',
    alpha:
      'Live DFA α1 helps estimate your first lactate threshold (LT1). Use it as a guide to stay below LT1 on easy runs between NSM sessions. Review FIT files online.',
    close: 'Dismiss TrueLabs recommendations',
  },
  es: {
    title:
      'Dos apps gratuitas para Garmin de TrueLabs, el creador de Norwegian Singles',
    hrv: 'Compara tu variabilidad de la frecuencia cardíaca (HRV) al despertar con tu rango habitual. La tendencia de varios días y tus sensaciones te ayudan a valorar cómo asimilas la carga y si te recuperas entre sesiones de subumbral del NSM. Mídela en tu Garmin con banda de pecho y sin móvil. También puedes importar tu historial.',
    recovery: 'Sigue tu recuperación entre sesiones',
    easy: 'Controla la intensidad de los rodajes suaves',
    more: 'Cómo usarlas en tu semana de NSM',
    alpha:
      'El DFA α1 en directo ayuda a estimar tu primer umbral de lactato (LT1). En los rodajes suaves del NSM, te orienta para mantenerte por debajo del LT1 y llegar con menos fatiga a la siguiente sesión. Analiza tus archivos FIT en la web.',
    close: 'Cerrar las recomendaciones de TrueLabs',
  },
  it: {
    title:
      'Due app gratuite per Garmin di TrueLabs, lo sviluppatore di Norwegian Singles',
    hrv: "Confronta l'andamento dell'HRV al risveglio con i tuoi valori abituali e le tue sensazioni per valutare il recupero tra le sessioni NSM. Misurala sul Garmin con fascia toracica, senza telefono. Puoi anche importare lo storico.",
    recovery: 'Segui il recupero tra le sessioni',
    easy: "Controlla l'intensità delle corse facili",
    more: 'Come usarle nella settimana NSM',
    alpha:
      'Il DFA α1 in tempo reale aiuta a stimare la prima soglia del lattato (LT1). Usala come riferimento per restare sotto soglia nelle corse facili del metodo NSM. Analizza i file FIT sul web.',
    close: 'Chiudi i suggerimenti di TrueLabs',
    langNote: 'In inglese',
  },
  'pt-BR': {
    title:
      'Dois apps gratuitos para Garmin da TrueLabs, criadora do Norwegian Singles',
    hrv: 'Compare a tendência da sua VFC ao acordar com seus valores habituais e com o que sente para avaliar a recuperação entre treinos do NSM. Meça no Garmin com cinta peitoral, sem celular. Você também pode importar seu histórico.',
    recovery: 'Acompanhe a recuperação entre treinos',
    easy: 'Controle o esforço nos treinos leves',
    more: 'Como usar os apps na semana de NSM',
    alpha:
      'O DFA α1 ao vivo ajuda a estimar o primeiro limiar de lactato (LT1). Use essa referência para correr abaixo dele nos dias leves do NSM. Analise arquivos FIT na web.',
    close: 'Fechar recomendações da TrueLabs',
    langNote: 'Em inglês',
  },
  fr: {
    title:
      'Deux applis Garmin gratuites de TrueLabs, créateur de Norwegian Singles',
    hrv: 'Comparez la tendance de votre VFC au réveil à vos valeurs habituelles et à vos sensations pour évaluer votre récupération entre les séances NSM. Mesurez-la sur votre Garmin avec une ceinture cardio, sans téléphone. Vous pouvez aussi importer votre historique.',
    recovery: 'Suivez votre récupération entre les séances',
    easy: "Gérez l'effort en footing",
    more: 'Comment les utiliser dans votre semaine NSM',
    alpha:
      'Le DFA α1 en direct aide à estimer le premier seuil lactique (LT1). Ce repère vous aide à rester sous ce seuil lors des footings faciles du NSM. Analysez vos fichiers FIT en ligne.',
    close: 'Masquer les recommandations de TrueLabs',
    langNote: 'En anglais',
  },
  de: {
    title:
      'Zwei kostenlose Garmin-Apps von TrueLabs, dem Entwickler von Norwegian Singles',
    hrv: 'Vergleiche deinen morgendlichen HRV-Verlauf mit deinen üblichen Werten und deinem Körpergefühl. So kannst du die Erholung zwischen NSM-Einheiten einschätzen. Miss auf deiner Garmin mit Brustgurt, ohne Handy. Frühere Messwerte kannst du importieren.',
    recovery: 'Erholung zwischen Einheiten verfolgen',
    easy: 'Lockere Läufe locker halten',
    more: 'So nutzt du die Apps in deiner NSM-Woche',
    alpha:
      'Der Live-Wert von DFA α1 hilft dir, deine erste Laktatschwelle (LT1) abzuschätzen. Orientiere dich daran, um bei lockeren NSM-Läufen darunter zu bleiben. Analysiere FIT-Dateien online.',
    close: 'TrueLabs-Empfehlungen ausblenden',
    langNote: 'Auf Englisch',
  },
  ko: {
    title: 'Norwegian Singles를 만든 TrueLabs의 무료 Garmin 앱 두 가지',
    hrv: '기상 직후의 심박 변이도(HRV) 추세를 평소 수치와 비교하고 몸 상태도 함께 살펴보세요. NSM 훈련 사이에 얼마나 회복했는지 가늠할 수 있어요. 휴대폰 없이 Garmin 시계와 가슴 스트랩으로 측정하고 기존 기록도 가져올 수 있습니다.',
    recovery: '훈련 사이 회복 상태 확인',
    easy: '가벼운 달리기 강도 조절',
    more: 'NSM 훈련에 활용하는 방법',
    alpha:
      '실시간 DFA α1으로 첫 번째 젖산 역치(LT1)를 추정해 보세요. NSM의 가벼운 달리기 날에는 이 역치 아래로 강도를 유지하는 데 참고하세요. 웹에서 FIT 파일도 분석할 수 있습니다.',
    close: 'TrueLabs 추천 닫기',
    langNote: '영어',
  },
};

export function getTrueLabsCopy(locale: Locale): TrueLabsCopy {
  return {
    ...TRUE_LABS_COPY.en,
    ...(TRUE_LABS_COPY[locale] ?? TRUE_LABS_COPY.en),
  };
}

const PLAN_ERROR_BOUNDARY_COPY: Record<Locale, PlanErrorBoundaryCopy> = {
  en: {
    title: 'Your plan could not be displayed',
    body: 'Something went wrong while loading this training plan. Reset your saved plan and create a fresh one.',
    action: 'Create a new plan',
  },
  es: {
    title: 'No pudimos mostrar tu plan',
    body: 'Algo salió mal al cargar este plan de entrenamiento. Restablece tu plan guardado y crea uno nuevo.',
    action: 'Crear un nuevo plan',
  },
  ko: {
    title: '플랜을 표시할 수 없습니다',
    body: '훈련 플랜을 불러오는 중 문제가 발생했습니다. 저장된 플랜을 초기화하고 새 플랜을 만들어 주세요.',
    action: '새 플랜 만들기',
  },
  de: {
    title: 'Dein Plan konnte nicht angezeigt werden',
    body: 'Beim Laden dieses Trainingsplans ist ein Problem aufgetreten. Setze deinen gespeicherten Plan zurück und erstelle einen neuen.',
    action: 'Neuen Plan erstellen',
  },
  fr: {
    title: "Votre plan n'a pas pu s'afficher",
    body: 'Un problème est survenu lors du chargement de ce plan. Réinitialisez votre plan enregistré et créez-en un nouveau.',
    action: 'Créer un nouveau plan',
  },
  it: {
    title: 'Impossibile visualizzare il tuo piano',
    body: 'Si è verificato un problema durante il caricamento del piano. Ripristina il piano salvato e creane uno nuovo.',
    action: 'Crea un nuovo piano',
  },
  'pt-BR': {
    title: 'Não foi possível exibir seu plano',
    body: 'Algo deu errado ao carregar este plano de treino. Redefina seu plano salvo e crie um novo.',
    action: 'Criar um novo plano',
  },
};

export function getPlanErrorBoundaryCopy(
  locale: Locale,
): PlanErrorBoundaryCopy {
  return {
    ...PLAN_ERROR_BOUNDARY_COPY.en,
    ...(PLAN_ERROR_BOUNDARY_COPY[locale] ?? PLAN_ERROR_BOUNDARY_COPY.en),
  };
}

const SHARE_CARD_TEXT: Record<
  Locale,
  { subtitle: string; fiveK: string; tagline: string }
> = {
  es: {
    subtitle: 'Mis ritmos sub-umbral',
    fiveK: '5K',
    tagline: 'Calcula los tuyos gratis en',
  },
  en: {
    subtitle: 'My sub-threshold paces',
    fiveK: '5K',
    tagline: 'Calculate yours free at',
  },
  it: {
    subtitle: 'I miei ritmi sotto soglia',
    fiveK: '5K',
    tagline: 'Calcola gratis i tuoi ritmi su',
  },
  'pt-BR': {
    subtitle: 'Meus ritmos sub-limiar',
    fiveK: '5K',
    tagline: 'Calcule seus ritmos grátis em',
  },
  ko: {
    subtitle: '내 서브스레숄드 페이스',
    fiveK: '5K',
    tagline: '무료로 계산하기',
  },
  de: {
    subtitle: 'Meine Sub-Threshold-Paces',
    fiveK: '5K',
    tagline: 'Kostenlos berechnen auf',
  },
  fr: {
    subtitle: 'Mes allures sous-seuil',
    fiveK: '5K',
    tagline: 'Calculez les vôtres gratuitement sur',
  },
};

export function getShareCardCopy(locale: Locale): ShareCardCopy {
  const loc = resolveLocale(locale);
  const base = {
    ...SHARE_CARD_TEXT.en,
    ...SHARE_CARD_TEXT[loc],
  };
  return {
    ...base,
    caption: t(loc, 'share.caption'),
    rowLabels: {
      reps3: loc === 'ko' ? '3분 반복' : t(loc, 'plan.reps3'),
      reps6: loc === 'ko' ? '6분 반복' : t(loc, 'plan.reps6'),
      reps10: loc === 'ko' ? '10분 반복' : t(loc, 'plan.reps10'),
      marathonPace:
        loc === 'ko' ? '마라톤 페이스' : t(loc, 'plan.marathonPace'),
      easyPace: loc === 'ko' ? '이지 페이스' : t(loc, 'plan.easyPace'),
    },
  };
}

const RACE_OPTIONS: ReadonlyArray<{
  value: RaceDistance;
  labels: Record<Locale, string>;
}> = [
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
];

const TRAINING_FORM_LABELS: Record<Locale, TrainingFormLabels> = {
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
    hours: 'Weekly training hours',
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
    marathonLeadTimeOne: 'Shortened build: {weeks} week, ending on race day.',
    marathonLeadTimeOther:
      'Shortened build: {weeks} weeks, ending on race day.',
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
    hours: 'Ore di allenamento settimanali',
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
    marathonLeadTimeOne:
      'Preparazione ridotta: {weeks} settimana fino alla gara.',
    marathonLeadTimeOther:
      'Preparazione ridotta: {weeks} settimane fino alla gara.',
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
    hours: 'Horas de treino por semana',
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
    marathonLeadTimeOne: 'Preparação reduzida: {weeks} semana até a prova.',
    marathonLeadTimeOther: 'Preparação reduzida: {weeks} semanas até a prova.',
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
    hours: 'Horas de entrenamiento / semana',
    hoursHint: 'Plan más cercano:',
    doubleLabel: 'Doble umbral',
    minutes: 'Minutos',
    hoursLimit: 'Umbral simple. El tiempo extra se suma a los rodajes suaves.',
    doubleHint:
      'Series largas por la mañana y cortas por la tarde. Dos rodajes suaves entre días de umbral. El plan de maratón es independiente.',
    submit: 'Generar plan',
    updatePlan: 'Actualizar plan',
    cancel: 'Cancelar',
    marathonDateLabel: 'Fecha del maratón (opcional)',
    marathonDateHint: 'Genera un plan de 15 semanas.',
    marathonLeadTimeOne:
      'Plan abreviado de {weeks} semana que termina el día de la carrera.',
    marathonLeadTimeOther:
      'Plan abreviado de {weeks} semanas que termina el día de la carrera.',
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
    hours: '주간 훈련 시간',
    hoursHint: '가장 가까운 플랜:',
    doubleLabel: '더블 역치',
    minutes: '분',
    hoursLimit: '싱글 역치 훈련입니다. 추가 시간은 가벼운 달리기에 배분합니다.',
    doubleHint:
      '오전에는 긴 반복주, 오후에는 짧은 반복주를 합니다. 그 사이에는 가볍게 두 번 달립니다. 마라톤 계획은 별도입니다.',
    submit: '플랜 생성',
    updatePlan: '플랜 업데이트',
    cancel: '취소',
    marathonDateLabel: '마라톤 날짜(선택)',
    marathonDateHint: '15주 빌드업 플랜을 생성합니다.',
    marathonLeadTimeOne: '대회 당일까지 {weeks}주 단축 훈련 계획입니다.',
    marathonLeadTimeOther: '대회 당일까지 {weeks}주 단축 훈련 계획입니다.',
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
    hours: 'Wöchentliche Trainingsstunden',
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
    marathonLeadTimeOne:
      'Verkürzter Plan über {weeks} Woche bis zum Wettkampf.',
    marathonLeadTimeOther:
      'Verkürzter Plan über {weeks} Wochen bis zum Wettkampf.',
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
    hours: "Heures d'entraînement / semaine",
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
    marathonLeadTimeOne: "Plan raccourci de {weeks} semaine jusqu'à la course.",
    marathonLeadTimeOther:
      "Plan raccourci de {weeks} semaines jusqu'à la course.",
  },
};

const EQUIV_LABELS: Record<
  '42K' | '21K' | '15K' | '10K' | '5K',
  Record<Locale, string>
> = {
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

const LIVE_PREVIEW_LABELS: Record<Locale, LivePreviewLabels> = {
  en: {
    sampleBadge: 'Example',
    liveBadge: 'Live paces',
    tabNsa: 'Key sessions',
    tabVdot: 'VDOT Zones',
    outputTabsLabel: 'Live pace view',
    displayUnit: 'Workout display unit',
    easySession: '{minutes} min easy',
    doubleEasySession: '{morning} + {afternoon} min easy',
    ctaButton: 'Open full 7-day plan & exports',
    ctaCaption: 'All 7 days, watch exports, and printable schedule',
    supportPrompt: 'Helpful paces? Keep this calculator free',
    vdotTraining: 'Zones',
    vdotEquivalent: 'Equivalents',
    vdotEasy: 'Easy (E)',
    vdotMarathon: 'Marathon (M)',
    vdotThreshold: 'Threshold (T)',
    vdotInterval: 'Interval (I)',
    vdotRepetition: 'Repetition (R)',
    vdotOutOfRange:
      'This result is outside the usual VDOT range (30 to 85), so treat the numbers as rough.',
  },
  it: {
    sampleBadge: 'Esempio',
    liveBadge: 'Ritmi live',
    tabNsa: 'Sessioni chiave',
    tabVdot: 'Zone VDOT',
    outputTabsLabel: 'Vista ritmi live',
    displayUnit: 'Unità di visualizzazione allenamento',
    easySession: '{minutes} min corsa lenta',
    doubleEasySession: '{morning} + {afternoon} min lenta',
    ctaButton: 'Apri il piano 7 giorni ed esportazioni',
    ctaCaption: 'Tutti i 7 giorni, export per orologio e scheda stampabile',
    supportPrompt: 'Ritmi utili? Aiuta a tenere gratuito questo strumento',
    vdotTraining: 'Zone',
    vdotEquivalent: 'Equivalenze',
    vdotEasy: 'Lento (E)',
    vdotMarathon: 'Maratona (M)',
    vdotThreshold: 'Soglia (T)',
    vdotInterval: 'Intervallo (I)',
    vdotRepetition: 'Ripetizione (R)',
    vdotOutOfRange:
      "Questo risultato è fuori dall'intervallo abituale del VDOT (30 a 85), quindi considera i numeri indicativi.",
  },
  'pt-BR': {
    sampleBadge: 'Exemplo',
    liveBadge: 'Ritmos ao vivo',
    tabNsa: 'Treinos principais',
    tabVdot: 'Zonas VDOT',
    outputTabsLabel: 'Visualização de ritmos',
    displayUnit: 'Unidade de exibição do treino',
    easySession: '{minutes} min leve',
    doubleEasySession: '{morning} + {afternoon} min leve',
    ctaButton: 'Abrir plano de 7 dias e exportações',
    ctaCaption:
      'Todos os 7 dias, exportação para relógio e versão para impressão',
    supportPrompt: 'Ritmos úteis? Ajude a manter esta calculadora gratuita',
    vdotTraining: 'Zonas',
    vdotEquivalent: 'Equivalências',
    vdotEasy: 'Leve (E)',
    vdotMarathon: 'Maratona (M)',
    vdotThreshold: 'Limiar (T)',
    vdotInterval: 'Intervalado (I)',
    vdotRepetition: 'Repetição (R)',
    vdotOutOfRange:
      'Este resultado está fora da faixa usual de VDOT (30 a 85), então trate os números como aproximados.',
  },
  es: {
    sampleBadge: 'Ejemplo',
    liveBadge: 'Ritmos en vivo',
    tabNsa: 'Sesiones clave',
    tabVdot: 'Zonas VDOT',
    outputTabsLabel: 'Vista de ritmos en vivo',
    displayUnit: 'Unidad de visualización del entrenamiento',
    easySession: '{minutes} min fácil',
    doubleEasySession: '{morning} + {afternoon} min fácil',
    ctaButton: 'Abrir plan de 7 días y descargas',
    ctaCaption: 'Los 7 días, exportación al reloj y calendario imprimible',
    supportPrompt: '¿Te sirven los ritmos? Mantén gratis esta calculadora',
    vdotTraining: 'Zonas',
    vdotEquivalent: 'Equivalentes',
    vdotEasy: 'Fácil (E)',
    vdotMarathon: 'Maratón (M)',
    vdotThreshold: 'Umbral (T)',
    vdotInterval: 'Intervalo (I)',
    vdotRepetition: 'Repetición (R)',
    vdotOutOfRange:
      'Este resultado queda fuera del rango habitual de VDOT (30 a 85), así que toma los números como orientativos.',
  },
  ko: {
    sampleBadge: '예시',
    liveBadge: '실시간 페이스',
    tabNsa: '주요 훈련',
    tabVdot: 'VDOT 구역',
    outputTabsLabel: '실시간 페이스 보기',
    displayUnit: '운동 표시 단위',
    easySession: '{minutes}분 이지',
    doubleEasySession: '{morning} + {afternoon}분 이지',
    ctaButton: '전체 7일 플랜 및 내보내기 열기',
    ctaCaption: '7일 전체 일정, 워치 내보내기, 인쇄용 스케줄',
    supportPrompt: '페이스가 도움이 됐나요? 무료 계산기 유지 응원하기',
    vdotTraining: '훈련 구역',
    vdotEquivalent: '등가 기록',
    vdotEasy: '이지 (E)',
    vdotMarathon: '마라톤 (M)',
    vdotThreshold: '역치 (T)',
    vdotInterval: '인터벌 (I)',
    vdotRepetition: '반복 (R)',
    vdotOutOfRange:
      '이 기록은 일반적인 VDOT 범위(30~85)를 벗어나므로 수치를 대략적인 참고용으로만 봐 주세요.',
  },
  de: {
    sampleBadge: 'Beispiel',
    liveBadge: 'Live-Paces',
    tabNsa: 'Kerneinheiten',
    tabVdot: 'VDOT-Zonen',
    outputTabsLabel: 'Live-Pace-Ansicht',
    displayUnit: 'Anzeigeeinheit für Training',
    easySession: '{minutes} min locker',
    doubleEasySession: '{morning} + {afternoon} min locker',
    ctaButton: 'Kompletten 7-Tage-Plan & Exporte öffnen',
    ctaCaption: 'Alle 7 Tage, Uhr-Exporte und druckbarer Plan',
    supportPrompt: 'Hilfreiche Paces? Halte diesen Rechner kostenlos',
    vdotTraining: 'Zonen',
    vdotEquivalent: 'Äquivalente',
    vdotEasy: 'Locker (E)',
    vdotMarathon: 'Marathon (M)',
    vdotThreshold: 'Schwelle (T)',
    vdotInterval: 'Intervall (I)',
    vdotRepetition: 'Wiederholung (R)',
    vdotOutOfRange:
      'Dieses Ergebnis liegt außerhalb des üblichen VDOT-Bereichs (30 bis 85), nimm die Werte also nur als grobe Orientierung.',
  },
  fr: {
    sampleBadge: 'Exemple',
    liveBadge: 'Allures en direct',
    tabNsa: 'Séances clés',
    tabVdot: 'Zones VDOT',
    outputTabsLabel: "Vue d'allures en direct",
    displayUnit: "Unité d'affichage de l'entraînement",
    easySession: '{minutes} min facile',
    doubleEasySession: '{morning} + {afternoon} min facile',
    ctaButton: 'Ouvrir le plan 7 jours et exports',
    ctaCaption: 'Les 7 jours, exports montre et planning imprimable',
    supportPrompt: 'Allures utiles ? Aidez à garder cet outil gratuit',
    vdotTraining: 'Zones',
    vdotEquivalent: 'Équivalents',
    vdotEasy: 'Facile (E)',
    vdotMarathon: 'Marathon (M)',
    vdotThreshold: 'Seuil (T)',
    vdotInterval: 'Intervalle (I)',
    vdotRepetition: 'Répétition (R)',
    vdotOutOfRange:
      'Ce résultat est hors de la plage habituelle du VDOT (30 à 85), considère donc les chiffres comme approximatifs.',
  },
};

export function getLivePreviewCopy(locale: Locale): LivePreviewCopy {
  const loc = resolveLocale(locale);
  return {
    labels: {
      ...LIVE_PREVIEW_LABELS.en,
      ...LIVE_PREVIEW_LABELS[loc],
    },
    equivLabels: {
      '42K': EQUIV_LABELS['42K'][loc] || EQUIV_LABELS['42K'].en,
      '21K': EQUIV_LABELS['21K'][loc] || EQUIV_LABELS['21K'].en,
      '15K': EQUIV_LABELS['15K'][loc] || EQUIV_LABELS['15K'].en,
      '10K': EQUIV_LABELS['10K'][loc] || EQUIV_LABELS['10K'].en,
      '5K': EQUIV_LABELS['5K'][loc] || EQUIV_LABELS['5K'].en,
    },
    shortDayNames: SHORT_DAY_NAMES[loc] ?? SHORT_DAY_NAMES.en,
    hoursPerWeek: t(loc, 'plan.hoursPerWeek'),
    totalMinutes: t(loc, 'plan.totalMinutes'),
    subTModeAria: t(loc, 'schedule.subTModeAria'),
    subTTime: t(loc, 'schedule.subTTime'),
    subTDistance: t(loc, 'schedule.subTDistance'),
    supportFloatingButton: t(loc, 'support.floatingButton'),
    weeklyTarget: t(loc, 'plan.weeklyTarget'),
    summaryWeeklyTime: t(loc, 'plan.summaryWeeklyTime'),
    quality: t(loc, 'plan.quality'),
    morning: t(loc, 'plan.morning'),
    afternoon: t(loc, 'plan.afternoon'),
  };
}

export function getPaceModelCopy(locale: Locale): PaceModelCopy {
  const loc = resolveLocale(locale);
  return {
    label: t(loc, 'paceModel.label'),
    nsm: t(loc, 'paceModel.nsm'),
    bakken: t(loc, 'paceModel.bakken'),
    bakkenDoubles: t(loc, 'paceModel.bakkenDoubles'),
    nsmDoubles: t(loc, 'paceModel.nsmDoubles'),
    hint: t(loc, 'paceModel.hint'),
    doublesHint: t(loc, 'paceModel.doublesHint'),
  };
}

export function getTrainingFormCopy(
  locale: Locale,
  options?: { compact?: boolean },
): TrainingFormCopy {
  const loc = resolveLocale(locale);
  const raceOptions: TrainingFormRaceOption[] = RACE_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.labels[loc] || opt.labels.en,
  }));
  const copy: TrainingFormCopy = {
    labels: {
      ...TRAINING_FORM_LABELS.en,
      ...TRAINING_FORM_LABELS[loc],
    },
    hoursPerWeek: t(loc, 'plan.hoursPerWeek'),
    advancedLimit: t(loc, 'plan.advancedLimit'),
    chooseDoubles: t(loc, 'plan.chooseDoubles'),
    advancedWarning: t(loc, 'plan.advancedWarning'),
    xSession: t(loc, 'plan.xSession'),
    xHint: t(loc, 'plan.xHint'),
    raceOptions,
    errors: getTrainingFormErrorCopy(loc),
    paceModel: getPaceModelCopy(loc),
  };
  if (!options?.compact) {
    copy.livePreview = getLivePreviewCopy(locale);
  }
  return copy;
}

const DAY_LABELS: Record<DayOfWeek, Record<Locale, string>> = {
  monday: {
    en: 'Monday',
    it: 'Lunedì',
    'pt-BR': 'Segunda-feira',
    es: 'Lunes',
    ko: '월요일',
    de: 'Montag',
    fr: 'Lundi',
  },
  tuesday: {
    en: 'Tuesday',
    it: 'Martedì',
    'pt-BR': 'Terça-feira',
    es: 'Martes',
    ko: '화요일',
    de: 'Dienstag',
    fr: 'Mardi',
  },
  wednesday: {
    en: 'Wednesday',
    it: 'Mercoledì',
    'pt-BR': 'Quarta-feira',
    es: 'Miércoles',
    ko: '수요일',
    de: 'Mittwoch',
    fr: 'Mercredi',
  },
  thursday: {
    en: 'Thursday',
    it: 'Giovedì',
    'pt-BR': 'Quinta-feira',
    es: 'Jueves',
    ko: '목요일',
    de: 'Donnerstag',
    fr: 'Jeudi',
  },
  friday: {
    en: 'Friday',
    it: 'Venerdì',
    'pt-BR': 'Sexta-feira',
    es: 'Viernes',
    ko: '금요일',
    de: 'Freitag',
    fr: 'Vendredi',
  },
  saturday: {
    en: 'Saturday',
    it: 'Sabato',
    'pt-BR': 'Sábado',
    es: 'Sábado',
    ko: '토요일',
    de: 'Samstag',
    fr: 'Samedi',
  },
  sunday: {
    en: 'Sunday',
    it: 'Domenica',
    'pt-BR': 'Domingo',
    es: 'Domingo',
    ko: '일요일',
    de: 'Sonntag',
    fr: 'Dimanche',
  },
};

const PLAN_VIEWER_TEXT: Record<Locale, PlanViewerTextCopy> = {
  en: {
    empty: "You don't have a plan yet",
    create: 'Create my plan',
    paces: 'Paces',
    marathon: 'Marathon',
    share: 'Share',
    copied: 'Copied',
    image: 'Image',
    editInputs: 'Edit inputs',
    reset: 'Reset plan',
    confirmReset: 'Delete your saved plan and start over?',
    sharePlan: 'Share plan',
    shareImage: 'Share as image',
    linkCopied: 'Plan link copied',
    shareFailed: 'Could not share plan link',
    imageShared: 'Pace card shared',
    imageDownloaded: 'Pace card downloaded',
    imageFailed: 'Could not create pace card image',
    unit: 'Unit',
    wucd: 'WU+CD incl.',
    recovery: 'recovery',
  },
  it: {
    empty: 'Non hai ancora un piano',
    create: 'Crea il mio piano',
    paces: 'Ritmi',
    marathon: 'Maratona',
    share: 'Condividi',
    copied: 'Copiato',
    image: 'Immagine',
    editInputs: 'Modifica dati',
    reset: 'Azzera piano',
    confirmReset: 'Eliminare il piano salvato e ricominciare?',
    sharePlan: 'Condividi il piano',
    shareImage: 'Condividi come immagine',
    linkCopied: 'Link del piano copiato',
    shareFailed: 'Impossibile condividere il link del piano',
    imageShared: 'Scheda ritmi condivisa',
    imageDownloaded: 'Scheda ritmi scaricata',
    imageFailed: "Impossibile creare l'immagine dei ritmi",
    unit: 'Unità',
    wucd: 'risc. e defat. inclusi',
    recovery: 'recupero',
  },
  'pt-BR': {
    empty: 'Você ainda não tem um plano',
    create: 'Criar meu plano',
    paces: 'Ritmos',
    marathon: 'Maratona',
    share: 'Compartilhar',
    copied: 'Copiado',
    image: 'Imagem',
    editInputs: 'Editar dados',
    reset: 'Redefinir plano',
    confirmReset: 'Excluir o plano salvo e recomeçar?',
    sharePlan: 'Compartilhar plano',
    shareImage: 'Compartilhar como imagem',
    linkCopied: 'Link do plano copiado',
    shareFailed: 'Não foi possível compartilhar o link do plano',
    imageShared: 'Imagem dos ritmos compartilhada',
    imageDownloaded: 'Imagem dos ritmos baixada',
    imageFailed: 'Não foi possível gerar a imagem dos ritmos',
    unit: 'Unidade',
    wucd: 'aquec. e desaquec. incluídos',
    recovery: 'recuperação',
  },
  es: {
    empty: 'Aún no tienes un plan',
    create: 'Crear mi plan',
    paces: 'Ritmos',
    marathon: 'Maratón',
    share: 'Compartir',
    copied: 'Copiado',
    image: 'Imagen',
    editInputs: 'Editar datos',
    reset: 'Restablecer plan',
    confirmReset: '¿Borrar el plan guardado y empezar de nuevo?',
    sharePlan: 'Compartir plan',
    shareImage: 'Compartir como imagen',
    linkCopied: 'Enlace del plan copiado',
    shareFailed: 'No se pudo compartir el enlace del plan',
    imageShared: 'Tarjeta de ritmos compartida',
    imageDownloaded: 'Tarjeta de ritmos descargada',
    imageFailed: 'No se pudo crear la imagen de ritmos',
    unit: 'Unidad',
    wucd: 'cal.+vuelta a calma incl.',
    recovery: 'recup.',
  },
  ko: {
    empty: '아직 플랜이 없습니다',
    create: '플랜 만들기',
    paces: '페이스',
    marathon: '마라톤',
    share: '공유',
    copied: '복사됨',
    image: '이미지',
    editInputs: '입력 수정',
    reset: '계획 초기화',
    confirmReset: '저장된 계획을 삭제하고 처음부터 시작할까요?',
    sharePlan: '플랜 공유',
    shareImage: '이미지로 공유',
    linkCopied: '플랜 링크가 복사되었습니다',
    shareFailed: '플랜 링크를 공유할 수 없습니다',
    imageShared: '페이스 카드가 공유되었습니다',
    imageDownloaded: '페이스 카드가 저장되었습니다',
    imageFailed: '페이스 카드 이미지를 만들 수 없습니다',
    unit: '단위',
    wucd: '워밍업+쿨다운 포함',
    recovery: '회복',
  },
  de: {
    empty: 'Du hast noch keinen Plan',
    create: 'Plan erstellen',
    paces: 'Paces',
    marathon: 'Marathon',
    share: 'Teilen',
    copied: 'Kopiert',
    image: 'Bild',
    editInputs: 'Eingaben ändern',
    reset: 'Plan zurücksetzen',
    confirmReset: 'Gespeicherten Plan löschen und neu beginnen?',
    sharePlan: 'Plan teilen',
    shareImage: 'Als Bild teilen',
    linkCopied: 'Planlink kopiert',
    shareFailed: 'Planlink konnte nicht geteilt werden',
    imageShared: 'Pace-Karte geteilt',
    imageDownloaded: 'Pace-Karte heruntergeladen',
    imageFailed: 'Pace-Karte konnte nicht erstellt werden',
    unit: 'Einheit',
    wucd: 'inkl. Ein-/Auslaufen',
    recovery: 'Pause',
  },
  fr: {
    empty: "Tu n'as pas encore de plan",
    create: 'Créer mon plan',
    paces: 'Allures',
    marathon: 'Marathon',
    share: 'Partager',
    copied: 'Copié',
    image: 'Image',
    editInputs: 'Modifier les données',
    reset: 'Réinitialiser le plan',
    confirmReset: 'Supprimer le plan enregistré et recommencer ?',
    sharePlan: 'Partager le plan',
    shareImage: 'Partager en image',
    linkCopied: 'Lien du plan copié',
    shareFailed: 'Impossible de partager le lien du plan',
    imageShared: "Carte d'allures partagée",
    imageDownloaded: "Carte d'allures téléchargée",
    imageFailed: "Impossible de créer l'image des allures",
    unit: 'Unité',
    wucd: 'éch.+retour au calme incl.',
    recovery: 'récup.',
  },
};

const RECOVERY_COPY: Record<Locale, PlanViewerRecoveryCopy> = {
  en: {
    invalidLinkTitle: 'This plan link could not be loaded',
    invalidLinkBody:
      'Some details in the shared link were invalid or incomplete. Create a new plan to continue.',
    invalidLinkFallbackTitle: 'This plan link could not be loaded',
    invalidLinkFallbackBody:
      'Some details in the shared link were invalid, so we restored your saved plan instead.',
    corruptStorageTitle: 'Your saved plan had to be reset',
    corruptStorageBody:
      'The plan saved in this browser was incomplete or corrupted and has been cleared. Create a new plan to continue.',
    createNew: 'Create a new plan',
  },
  es: {
    invalidLinkTitle: 'No se pudo cargar este enlace del plan',
    invalidLinkBody:
      'Algunos datos del enlace compartido no son válidos o están incompletos. Crea un nuevo plan para continuar.',
    invalidLinkFallbackTitle: 'No se pudo cargar este enlace del plan',
    invalidLinkFallbackBody:
      'Algunos datos del enlace compartido no son válidos, así que restauramos tu plan guardado.',
    corruptStorageTitle: 'Tuvimos que restablecer tu plan guardado',
    corruptStorageBody:
      'El plan guardado en este navegador estaba incompleto o dañado y se eliminó. Crea un nuevo plan para continuar.',
    createNew: 'Crear un nuevo plan',
  },
  ko: {
    invalidLinkTitle: '이 플랜 링크를 불러올 수 없습니다',
    invalidLinkBody:
      '공유된 링크의 일부 정보가 올바르지 않거나 누락되었습니다. 새 플랜을 만들어 계속 진행해 주세요.',
    invalidLinkFallbackTitle: '이 플랜 링크를 불러올 수 없습니다',
    invalidLinkFallbackBody:
      '공유된 링크의 일부 정보가 올바르지 않아 저장된 플랜을 대신 불러왔습니다.',
    corruptStorageTitle: '저장된 플랜을 초기화해야 했습니다',
    corruptStorageBody:
      '이 브라우저에 저장된 플랜 데이터가 손상되었거나 불완전하여 삭제되었습니다. 새 플랜을 만들어 계속 진행해 주세요.',
    createNew: '새 플랜 만들기',
  },
  de: {
    invalidLinkTitle: 'Dieser Plan-Link konnte nicht geladen werden',
    invalidLinkBody:
      'Einige Angaben im geteilten Link waren ungültig oder unvollständig. Erstelle einen neuen Plan, um fortzufahren.',
    invalidLinkFallbackTitle: 'Dieser Plan-Link konnte nicht geladen werden',
    invalidLinkFallbackBody:
      'Einige Angaben im geteilten Link waren ungültig, daher wurde stattdessen dein gespeicherter Plan geladen.',
    corruptStorageTitle: 'Dein gespeicherter Plan musste zurückgesetzt werden',
    corruptStorageBody:
      'Der in diesem Browser gespeicherte Plan war unvollständig oder beschädigt und wurde gelöscht. Erstelle einen neuen Plan, um fortzufahren.',
    createNew: 'Neuen Plan erstellen',
  },
  fr: {
    invalidLinkTitle: 'Impossible de charger ce lien de plan',
    invalidLinkBody:
      'Certaines informations du lien partagé étaient invalides ou incomplètes. Créez un nouveau plan pour continuer.',
    invalidLinkFallbackTitle: 'Impossible de charger ce lien de plan',
    invalidLinkFallbackBody:
      'Certaines informations du lien partagé étaient invalides, nous avons donc restauré votre plan enregistré.',
    corruptStorageTitle: 'Votre plan enregistré a dû être réinitialisé',
    corruptStorageBody:
      'Le plan enregistré dans ce navigateur était incomplet ou corrompu et a été effacé. Créez un nouveau plan pour continuer.',
    createNew: 'Créer un nouveau plan',
  },
  it: {
    invalidLinkTitle: 'Impossibile caricare questo link del piano',
    invalidLinkBody:
      'Alcuni dati nel link condiviso non erano validi o erano incompleti. Crea un nuovo piano per continuare.',
    invalidLinkFallbackTitle: 'Impossibile caricare questo link del piano',
    invalidLinkFallbackBody:
      'Alcuni dati nel link condiviso non erano validi, quindi abbiamo ripristinato il tuo piano salvato.',
    corruptStorageTitle: 'Il tuo piano salvato è stato ripristinato',
    corruptStorageBody:
      'Il piano salvato in questo browser era incompleto o danneggiato ed è stato rimosso. Crea un nuovo piano per continuare.',
    createNew: 'Crea un nuovo piano',
  },
  'pt-BR': {
    invalidLinkTitle: 'Não foi possível carregar este link do plano',
    invalidLinkBody:
      'Algumas informações do link compartilhado eram inválidas ou incompletas. Crie um novo plano para continuar.',
    invalidLinkFallbackTitle: 'Não foi possível carregar este link do plano',
    invalidLinkFallbackBody:
      'Algumas informações do link compartilhado eram inválidas, então restauramos seu plano salvo.',
    corruptStorageTitle: 'Seu plano salvo precisou ser redefinido',
    corruptStorageBody:
      'O plano salvo neste navegador estava incompleto ou corrompido e foi limpo. Crie um novo plano para continuar.',
    createNew: 'Criar um novo plano',
  },
};

export function getWorkoutTextCopy(locale: Locale): WorkoutTextCopy {
  const loc = resolveLocale(locale);
  return {
    ...workoutText.en,
    ...workoutText[loc],
  };
}

export function getBuilderCopy(locale: Locale): BuilderCopy {
  const loc = resolveLocale(locale);
  const entry = {
    ...builderText.en,
    ...builderText[loc],
  };
  return {
    day: entry.day,
    send: entry.send,
    sent: entry.sent,
    sync: entry.sync,
  };
}

export function getWorkoutExportCopy(locale: Locale): WorkoutExportCopy {
  const loc = resolveLocale(locale);
  const marathonBuild = getMarathonBuildClientCopy(loc);
  return {
    locale: loc,
    ui: pickUiKeys<WorkoutExportUiKey>(loc, WORKOUT_EXPORT_UI_KEYS),
    marathonLabels: marathonBuild.labels,
    mpSteadyTemplate: marathonBuild.mpSteadyTemplate,
    marathonGoalPace: marathonBuild.timed.goalPace,
    mpAbbr: loc === 'fr' ? 'AM' : 'MP',
    workouts: getWorkoutTextCopy(loc),
  };
}

function getWorkoutBuilderVdotCopy(locale: Locale): WorkoutBuilderVdotCopy {
  const loc = resolveLocale(locale);
  const entry = vdotCopy[loc];
  return {
    calcTitle: entry.calcTitle,
    modes: { ...entry.modes },
    distance: entry.distance,
    customDistance: entry.customDistance,
    customDistancePlaceholder: entry.customDistancePlaceholder,
    invalidCustomDistance: entry.invalidCustomDistance,
    time: entry.time,
    timePlaceholder: entry.timePlaceholder,
    pace: entry.pace,
    pacePlaceholder: entry.pacePlaceholder,
    invalidPace: entry.invalidPace,
    vdotInput: entry.vdotInput,
    vdotPlaceholder: entry.vdotPlaceholder,
    invalidVdot: entry.invalidVdot,
    unit: entry.unit,
    invalidTime: entry.invalidTime,
    outOfRange: entry.outOfRange,
    distances: { ...entry.distances },
    zones: {
      threshold: { name: entry.zones.threshold.name },
    },
  };
}

export function getWorkoutBuilderCopy(locale: Locale): WorkoutBuilderCopy {
  const loc = resolveLocale(locale);
  const marathonBuild = getMarathonBuildClientCopy(loc);
  return {
    locale: loc,
    ui: pickUiKeys<WorkoutBuilderUiKey>(loc, WORKOUT_BUILDER_UI_KEYS),
    marathonLabels: marathonBuild.labels,
    mpSteadyTemplate: marathonBuild.mpSteadyTemplate,
    marathonGoalPace: marathonBuild.timed.goalPace,
    mpAbbr: loc === 'fr' ? 'AM' : 'MP',
    workouts: getWorkoutTextCopy(loc),
    builder: getBuilderCopy(loc),
    vdot: getWorkoutBuilderVdotCopy(loc),
  };
}

export function getSessionOverrideCopy(locale: Locale): SessionOverrideCopy {
  const loc = resolveLocale(locale);
  return {
    ...sessionOverrideText.en,
    ...sessionOverrideText[loc],
  };
}

export function getPlanViewerCopy(locale: Locale): PlanViewerCopy {
  const loc = resolveLocale(locale);
  const dayLabels = {} as Record<DayOfWeek, string>;
  for (const day of Object.keys(DAY_LABELS) as DayOfWeek[]) {
    dayLabels[day] = DAY_LABELS[day][loc] || DAY_LABELS[day].en;
  }

  return {
    ui: pickUiKeys<PlanViewerUiKey>(loc, PLAN_VIEWER_UI_KEYS),
    text: {
      ...PLAN_VIEWER_TEXT.en,
      ...PLAN_VIEWER_TEXT[loc],
    },
    recovery: {
      ...RECOVERY_COPY.en,
      ...RECOVERY_COPY[loc],
    },
    dayLabels,
    mpAbbr: loc === 'fr' ? 'AM' : 'MP',
    marathonBuild: getMarathonBuildClientCopy(loc),
    errorBoundary: getPlanErrorBoundaryCopy(loc),
    trainingForm: getTrainingFormCopy(loc, { compact: true }),
    trueLabs: getTrueLabsCopy(loc),
    shareCard: getShareCardCopy(loc),
    workouts: getWorkoutTextCopy(loc),
    sessionOverrides: getSessionOverrideCopy(loc),
  };
}
