import type { Locale } from '../types';
import {
  formatBuildDistance,
  type MBMarathonSpecificDay,
} from '../lib/marathon-build';
import type { MarathonBuildClientCopy } from './island-copy-client';

/** Localized labels for the marathon build across all seven supported locales. */
const marathonBuildEn: Record<string, string> = {
  'Base Build': 'Base Build',
  'Parkrun Week': 'Parkrun Week',
  'Key Session': 'Key Session',
  Deload: 'Deload',
  'Peak Build': 'Peak Build',
  '10K Tune-up': '10K Tune-up',
  'Half Marathon Tune-up': 'Half Marathon Tune-up',
  'MP Introduction': 'MP Introduction',
  'Race Prep': 'Race Prep',
  'Taper & Race': 'Taper & Race',
  '10K Race': '10K Race',
  'Half Marathon': 'Half Marathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min WU + 10 km @ current MP + 25 min CD',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Goal MP with 2 min rests. 30 min WU + 30 min CD.',
};

const marathonBuildDe: Record<string, string> = {
  'Base Build': 'Grundlagenaufbau',
  'Parkrun Week': 'Parkrun-Woche',
  'Key Session': 'Schlüsseleinheit',
  Deload: 'Entlastungswoche',
  'Peak Build': 'Spitzenbelastung',
  '10K Tune-up': '10K-Vorbereitungsrennen',
  'Half Marathon Tune-up': 'Halbmarathon-Vorbereitungsrennen',
  'MP Introduction': 'Einstieg ins Marathontempo',
  'Race Prep': 'Wettkampfvorbereitung',
  'Taper & Race': 'Taper und Wettkampf',
  '10K Race': '10K-Wettkampf',
  'Half Marathon': 'Halbmarathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min Einlaufen + 10 km im aktuellen Marathontempo + 25 min Auslaufen',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100 % des Marathontempos, progressiv ohne Pause. 10 min Einlaufen + 10 min Auslaufen.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Marathon-Zieltempo mit 2 min Pause. 30 min Einlaufen + 30 min Auslaufen.',
};

const marathonBuildIt: Record<string, string> = {
  'Base Build': 'Costruzione della base',
  'Parkrun Week': 'Settimana del parkrun',
  'Key Session': 'Seduta chiave',
  Deload: 'Settimana di scarico',
  'Peak Build': 'Carico massimo',
  '10K Tune-up': 'Gara di preparazione sui 10 km',
  'Half Marathon Tune-up': 'Mezza maratona di preparazione',
  'MP Introduction': 'Introduzione al ritmo maratona',
  'Race Prep': 'Preparazione alla gara',
  'Taper & Race': 'Scarico e gara',
  '10K Race': 'Gara di 10 km',
  'Half Marathon': 'Mezza maratona',
  Marathon: 'Maratona',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min di riscaldamento + 10 km al ritmo maratona attuale + 25 min di defaticamento',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100% del ritmo maratona, in progressione senza pause. 10 min di riscaldamento + 10 min di defaticamento.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo maratona obiettivo con 2 min di recupero. 30 min di riscaldamento + 30 min di defaticamento.',
};

const marathonBuildPtBr: Record<string, string> = {
  'Base Build': 'Construção da base',
  'Parkrun Week': 'Semana de parkrun',
  'Key Session': 'Treino-chave',
  Deload: 'Semana de recuperação',
  'Peak Build': 'Pico de carga',
  '10K Tune-up': 'Prova preparatória de 10 km',
  'Half Marathon Tune-up': 'Meia maratona preparatória',
  'MP Introduction': 'Introdução ao ritmo de maratona',
  'Race Prep': 'Preparação para a prova',
  'Taper & Race': 'Polimento e prova',
  '10K Race': 'Prova de 10 km',
  'Half Marathon': 'Meia maratona',
  Marathon: 'Maratona',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min de aquecimento + 10 km no ritmo atual de maratona + 25 min de desaquecimento',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100% do ritmo de maratona, em progressão sem pausa. 10 min de aquecimento + 10 min de desaquecimento.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo-alvo de maratona com 2 min de recuperação. 30 min de aquecimento + 30 min de desaquecimento.',
};

const marathonBuildEs: Record<string, string> = {
  'Base Build': 'Construcción de base',
  'Parkrun Week': 'Semana de parkrun',
  'Key Session': 'Sesión clave',
  Deload: 'Semana de descarga',
  'Peak Build': 'Pico de carga',
  '10K Tune-up': 'Carrera preparatoria 10K',
  'Half Marathon Tune-up': 'Media maratón preparatoria',
  'MP Introduction': 'Introducción al ritmo maratón',
  'Race Prep': 'Preparación de carrera',
  'Taper & Race': 'Tapering y carrera',
  '10K Race': 'Carrera 10K',
  'Half Marathon': 'Media maratón',
  Marathon: 'Maratón',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min calentamiento + 10 km a ritmo maratón actual + 25 min enfriamiento',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100% ritmo maratón progresivo sin pausa. 10 min calentamiento + 10 min enfriamiento.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo maratón objetivo con 2 min de pausa. 30 min calentamiento + 30 min enfriamiento.',
};

const marathonBuildKo: Record<string, string> = {
  'Base Build': '기초 빌드업',
  'Parkrun Week': '파크런 주간',
  'Key Session': '핵심 세션',
  Deload: '디로드 주간',
  'Peak Build': '피크 빌드업',
  '10K Tune-up': '10K 점검 레이스',
  'Half Marathon Tune-up': '하프 마라톤 점검 레이스',
  'MP Introduction': '마라톤 페이스 도입',
  'Race Prep': '레이스 준비',
  'Taper & Race': '테이퍼 및 레이스',
  '10K Race': '10K 레이스',
  'Half Marathon': '하프 마라톤',
  Marathon: '마라톤',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25분 워밍업 + 현재 MP로 10 km + 25분 쿨다운',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100% MP 점진적 빌드, 휴식 없음. 10분 워밍업 + 10분 쿨다운.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    '목표 MP, 2분 휴식. 30분 워밍업 + 30분 쿨다운.',
};

const marathonBuildFr: Record<string, string> = {
  'Base Build': 'Construction de base',
  'Parkrun Week': 'Semaine parkrun',
  'Key Session': 'Séance clé',
  Deload: 'Semaine de récupération',
  'Peak Build': 'Pic de charge',
  '10K Tune-up': 'Course préparatoire 10 km',
  'Half Marathon Tune-up': 'Semi-marathon préparatoire',
  'MP Introduction': 'Introduction allure marathon',
  'Race Prep': 'Préparation course',
  'Taper & Race': 'Affûtage et course',
  '10K Race': 'Course 10 km',
  'Half Marathon': 'Semi-marathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min échauffement + 10 km à allure marathon actuelle + 25 min retour au calme',
  '92→93→100% MP progressive, no rest. 10 min WU + 10 min CD.':
    '92→93→100 % allure marathon progressif sans pause. 10 min échauffement + 10 min retour au calme.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Allure marathon cible avec 2 min de récupération. 30 min échauffement + 30 min retour au calme.',
};

export const marathonBuildCopy: Record<Locale, Record<string, string>> = {
  en: marathonBuildEn,
  de: marathonBuildDe,
  it: marathonBuildIt,
  'pt-BR': marathonBuildPtBr,
  es: marathonBuildEs,
  ko: marathonBuildKo,
  fr: marathonBuildFr,
};

export function localizeMarathonBuildText(
  text: string,
  locale: Locale,
): string {
  return marathonBuildCopy[locale]?.[text] ?? text;
}

const mpSteadyTemplates: Record<
  Locale,
  (wuCd: number, dist: string) => string
> = {
  en: (wuCd, dist) => `${wuCd} min WU + ${dist} @ current MP + ${wuCd} min CD`,
  de: (wuCd, dist) =>
    `${wuCd} min Einlaufen + ${dist} im aktuellen Marathontempo + ${wuCd} min Auslaufen`,
  it: (wuCd, dist) =>
    `${wuCd} min di riscaldamento + ${dist} al ritmo maratona attuale + ${wuCd} min di defaticamento`,
  'pt-BR': (wuCd, dist) =>
    `${wuCd} min de aquecimento + ${dist} no ritmo atual de maratona + ${wuCd} min de desaquecimento`,
  es: (wuCd, dist) =>
    `${wuCd} min calentamiento + ${dist} a ritmo maratón actual + ${wuCd} min enfriamiento`,
  ko: (wuCd, dist) => `${wuCd}분 워밍업 + 현재 MP로 ${dist} + ${wuCd}분 쿨다운`,
  fr: (wuCd, dist) =>
    `${wuCd} min échauffement + ${dist} à allure marathon actuelle + ${wuCd} min retour au calme`,
};

/**
 * Format a marathon-specific session's paceNote with unit-aware distances
 * and localized copy across all 7 locales.
 */
export function formatMarathonPaceNote(
  day: MBMarathonSpecificDay,
  unit: 'km' | 'mile',
  locale: Locale,
  custom = false,
): string | undefined {
  if (!day.paceNote) return undefined;
  if (day.warmupCooldownMin !== undefined && day.reps === 1) {
    const wuCd = Math.round(day.warmupCooldownMin / 2);
    const dist = formatBuildDistance(day.distanceM, unit, false);
    const note = mpSteadyTemplates[locale](wuCd, dist);
    return custom ? note.split(' + ')[1] : note;
  }
  const note = localizeMarathonBuildText(day.paceNote, locale);
  return custom ? note.split('. ')[0] : note;
}

export interface MarathonBuildUICopy {
  title: string;
  weeks: string;
  subtitle: (originalTierLabel: string, totalWeeks: number) => string;
  startsOn: (date: string) => string;
  lowVolumeNote: (originalTierLabel: string, tierLabel: string) => string;
  longRunScalingNote: (peakMin: number) => string;
  shortenedBanner: (
    totalWeeks: number,
    originalTierLabel: string,
    startDate?: string,
  ) => string;
  weekHoursPill: (hours: number) => string;
}

export const timedMarathonCopy: Record<
  Locale,
  {
    format: string;
    original: string;
    timed: string;
    description: string;
    overBudget: string;
    goalPace: string;
  }
> = {
  en: {
    format: 'Workout format',
    original: 'Original distances',
    timed: 'Timed adaptation',
    description:
      'Unofficial adaptation based on the book. The {budget} weekly budget can shorten reps within the suggested ranges. Easy runs and races keep their planned time.',
    goalPace: 'Goal marathon pace',
    overBudget: '{time} over budget',
  },
  es: {
    format: 'Formato de las sesiones',
    original: 'Distancias originales',
    timed: 'Adaptación por tiempo',
    description:
      'Adaptación no oficial basada en el libro. El límite de {budget} semanales puede acortar las series dentro de los rangos recomendados. Los rodajes suaves y las carreras conservan su duración.',
    goalPace: 'Ritmo objetivo de maratón',
    overBudget: '{time} por encima del tiempo previsto',
  },
  fr: {
    format: 'Format des séances',
    original: "Distances d'origine",
    timed: 'Adaptation en durée',
    description:
      'Adaptation non officielle basée sur le livre. Le budget de {budget} par semaine peut raccourcir les répétitions dans les plages conseillées. Les sorties faciles et les courses gardent leur durée prévue.',
    goalPace: 'Allure marathon cible',
    overBudget: '{time} au-delà du temps prévu',
  },
  de: {
    format: 'Trainingsformat',
    original: 'Originaldistanzen',
    timed: 'Anpassung nach Zeit',
    description:
      'Inoffizielle Anpassung nach dem Buch. Das Wochenbudget von {budget} kann Wiederholungen innerhalb der empfohlenen Spannen verkürzen. Lockere Läufe und Wettkämpfe behalten ihre geplante Dauer.',
    goalPace: 'Marathon-Zieltempo',
    overBudget: '{time} über dem Zeitbudget',
  },
  it: {
    format: 'Formato delle sedute',
    original: 'Distanze originali',
    timed: 'Adattamento a tempo',
    description:
      'Adattamento non ufficiale basato sul libro. Il limite di {budget} settimanali può accorciare le ripetute entro gli intervalli suggeriti. Le corse lente e le gare mantengono la durata prevista.',
    goalPace: 'Ritmo maratona obiettivo',
    overBudget: '{time} oltre il tempo previsto',
  },
  'pt-BR': {
    format: 'Formato dos treinos',
    original: 'Distâncias originais',
    timed: 'Adaptação por tempo',
    description:
      'Adaptação não oficial baseada no livro. O limite de {budget} semanais pode encurtar as repetições dentro das faixas sugeridas. Os treinos leves e as provas mantêm a duração prevista.',
    goalPace: 'Ritmo-alvo de maratona',
    overBudget: '{time} acima do tempo previsto',
  },
  ko: {
    format: '훈련 방식',
    original: '원래 거리',
    timed: '시간 기준 조정',
    description:
      '책을 바탕으로 한 비공식 조정입니다. 주간 훈련 시간 {budget}에 맞춰 권장 범위 내에서 반복 시간이 줄어들 수 있습니다. 이지런과 대회 일정의 소요 시간은 그대로입니다.',
    goalPace: '목표 마라톤 페이스',
    overBudget: '계획보다 {time} 초과',
  },
};

function formatDecimalHours(hours: number, locale: Locale): string {
  const raw = hours.toFixed(1);
  if (
    locale === 'it' ||
    locale === 'pt-BR' ||
    locale === 'es' ||
    locale === 'de' ||
    locale === 'fr'
  ) {
    return raw.replace('.', ',');
  }
  return raw;
}

export function getMarathonBuildCopy(locale: Locale): MarathonBuildUICopy {
  const shortBuild =
    (label: string): MarathonBuildUICopy['shortenedBanner'] =>
    (totalWeeks, originalTierLabel, startDate) => {
      const length = new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'week',
        unitDisplay: 'long',
      }).format(totalWeeks);
      return [label, length, originalTierLabel, startDate]
        .filter(Boolean)
        .join(' · ');
    };
  const map: Record<Locale, MarathonBuildUICopy> = {
    en: {
      title: 'Marathon Build',
      weeks: 'wks',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Original ${originalTierLabel} plan · ${totalWeeks}-week build`,
      startsOn: (date) => `Build starts ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Showing the original ${originalTierLabel} marathon build. If you train closer to ${tierLabel}, trim weekday easy runs rather than shortening the long runs or marathon-pace sessions.`,
      longRunScalingNote: (peakMin) =>
        `Long runs build up to ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} to match your estimated marathon time, capped at 3 h.`,
      shortenedBanner: shortBuild('Shortened build'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'en')} h`,
    },
    it: {
      title: 'Preparazione alla maratona',
      weeks: 'sett.',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Piano originale ${originalTierLabel} · ${totalWeeks} settimane`,
      startsOn: (date) => `La preparazione inizia il ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Mostra il piano maratona originale da ${originalTierLabel}. Se ti alleni intorno a ${tierLabel}, accorcia le corse lente infrasettimanali invece dei lunghi o delle sedute a ritmo maratona.`,
      longRunScalingNote: (peakMin) =>
        `I lunghi salgono fino a ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} in base al tempo stimato in maratona, con un limite di 3 h.`,
      shortenedBanner: shortBuild('Preparazione ridotta'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'it')} h`,
    },
    'pt-BR': {
      title: 'Preparação para maratona',
      weeks: 'sem.',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Plano original ${originalTierLabel} · ${totalWeeks} semanas`,
      startsOn: (date) => `A preparação começa em ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Mostrando o plano original de maratona de ${originalTierLabel}. Se você treina perto de ${tierLabel}, reduza as corridas leves durante a semana em vez de encurtar os longões ou treinos em ritmo de maratona.`,
      longRunScalingNote: (peakMin) =>
        `Os longões chegam a ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} para acompanhar o tempo estimado de maratona, com limite de 3 h.`,
      shortenedBanner: shortBuild('Preparação reduzida'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'pt-BR')} h`,
    },
    es: {
      title: 'Preparación Maratón',
      weeks: 'sem.',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Plan original ${originalTierLabel} · ${totalWeeks} semanas`,
      startsOn: (date) => `La preparación empieza el ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Mostrando el plan de maratón original de ${originalTierLabel}. Si entrenas cerca de ${tierLabel}, recorta los rodajes suaves entre semana en lugar de acortar las tiradas largas o sesiones a ritmo maratón.`,
      longRunScalingNote: (peakMin) =>
        `Las tiradas largas suben hasta ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} según tu tiempo estimado de maratón, con un tope de 3 h.`,
      shortenedBanner: shortBuild('Plan abreviado'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'es')} h`,
    },
    ko: {
      title: '마라톤 빌드업',
      weeks: '주',
      subtitle: (originalTierLabel, totalWeeks) =>
        `원본 ${originalTierLabel} 플랜 · ${totalWeeks}주 빌드업`,
      startsOn: (date) => `빌드업은 ${date}에 시작합니다.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `원본 ${originalTierLabel} 마라톤 빌드업을 표시 중입니다. 주간 훈련량이 ${tierLabel}에 가깝다면 장거리주나 마라톤 페이스 세션 대신 평일 이지런 시간을 줄이세요.`,
      longRunScalingNote: (peakMin) =>
        `장거리주는 예상 마라톤 완주 시간에 맞춰 최대 ${peakMin === 180 ? '180분(3시간)' : `${peakMin}분`}까지 늘어나며, 상한은 3시간입니다.`,
      shortenedBanner: shortBuild('단축 훈련 계획'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'ko')}시간`,
    },
    de: {
      title: 'Marathon-Aufbau',
      weeks: 'Wo.',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Originalplan ${originalTierLabel} · ${totalWeeks}-Wochen-Aufbau`,
      startsOn: (date) => `Aufbau startet am ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Angezeigt wird der originale ${originalTierLabel}-Marathonplan. Wenn du eher ${tierLabel} trainierst, kürze lockere Läufe unter der Woche statt langer Läufe oder Marathontempo-Einheiten.`,
      longRunScalingNote: (peakMin) =>
        `Lange Läufe steigern sich auf bis zu ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} entsprechend deiner geschätzten Marathonzeit, begrenzt auf 3 h.`,
      shortenedBanner: shortBuild('Verkürzter Plan'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'de')} h`,
    },
    fr: {
      title: 'Plan marathon',
      weeks: 'sem.',
      subtitle: (originalTierLabel, totalWeeks) =>
        `Plan original ${originalTierLabel} · ${totalWeeks} semaines`,
      startsOn: (date) => `Le plan commence le ${date}.`,
      lowVolumeNote: (originalTierLabel, tierLabel) =>
        `Affichage du plan marathon original ${originalTierLabel}. Si tu t'entraînes plutôt autour de ${tierLabel}, raccourcis les footings en semaine plutôt que les sorties longues ou séances à allure marathon.`,
      longRunScalingNote: (peakMin) =>
        `Les sorties longues montent jusqu'à ${peakMin === 180 ? '180 min (3 h)' : `${peakMin} min`} selon ton temps estimé au marathon, plafonnées à 3 h.`,
      shortenedBanner: shortBuild('Plan raccourci'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'fr')} h`,
    },
  };
  return map[locale];
}

const MARATHON_BUILD_CLIENT_TEMPLATES: Record<
  Locale,
  Omit<MarathonBuildClientCopy, 'labels' | 'timed'>
> = {
  en: {
    mpSteadyTemplate: '{wuCd} min WU + {dist} @ current MP + {wuCd} min CD',
    title: 'Marathon Build',
    weeks: 'wks',
    subtitleTemplate: 'Original {tier} plan · {weeks}-week build',
    startsOnTemplate: 'Build starts {date}.',
    lowVolumeNoteTemplate:
      'Showing the original {originalTier} marathon build. If you train closer to {tier}, trim weekday easy runs rather than shortening the long runs or marathon-pace sessions.',
    longRunScalingNoteTemplate:
      'Long runs build up to {peak} to match your estimated marathon time, capped at 3 h.',
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Shortened build',
    weekHoursPillTemplate: '~{hours} h',
  },
  it: {
    mpSteadyTemplate:
      '{wuCd} min di riscaldamento + {dist} al ritmo maratona attuale + {wuCd} min di defaticamento',
    title: 'Preparazione alla maratona',
    weeks: 'sett.',
    subtitleTemplate: 'Piano originale {tier} · {weeks} settimane',
    startsOnTemplate: 'La preparazione inizia il {date}.',
    lowVolumeNoteTemplate:
      'Mostra il piano maratona originale da {originalTier}. Se ti alleni intorno a {tier}, accorcia le corse lente infrasettimanali invece dei lunghi o delle sedute a ritmo maratona.',
    longRunScalingNoteTemplate:
      'I lunghi salgono fino a {peak} in base al tempo stimato in maratona, con un limite di 3 h.',
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Preparazione ridotta',
    weekHoursPillTemplate: '~{hours} h',
  },
  'pt-BR': {
    mpSteadyTemplate:
      '{wuCd} min de aquecimento + {dist} no ritmo atual de maratona + {wuCd} min de desaquecimento',
    title: 'Preparação para maratona',
    weeks: 'sem.',
    subtitleTemplate: 'Plano original {tier} · {weeks} semanas',
    startsOnTemplate: 'A preparação começa em {date}.',
    lowVolumeNoteTemplate:
      'Mostrando o plano original de maratona de {originalTier}. Se você treina perto de {tier}, reduza as corridas leves durante a semana em vez de encurtar os longões ou treinos em ritmo de maratona.',
    longRunScalingNoteTemplate:
      'Os longões chegam a {peak} para acompanhar o tempo estimado de maratona, com limite de 3 h.',
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Preparação reduzida',
    weekHoursPillTemplate: '~{hours} h',
  },
  es: {
    mpSteadyTemplate:
      '{wuCd} min calentamiento + {dist} a ritmo maratón actual + {wuCd} min enfriamiento',
    title: 'Preparación Maratón',
    weeks: 'sem.',
    subtitleTemplate: 'Plan original {tier} · {weeks} semanas',
    startsOnTemplate: 'La preparación empieza el {date}.',
    lowVolumeNoteTemplate:
      'Mostrando el plan de maratón original de {originalTier}. Si entrenas cerca de {tier}, recorta los rodajes suaves entre semana en lugar de acortar las tiradas largas o sesiones a ritmo maratón.',
    longRunScalingNoteTemplate:
      'Las tiradas largas suben hasta {peak} según tu tiempo estimado de maratón, con un tope de 3 h.',
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Plan abreviado',
    weekHoursPillTemplate: '~{hours} h',
  },
  ko: {
    mpSteadyTemplate: '{wuCd}분 워밍업 + 현재 MP로 {dist} + {wuCd}분 쿨다운',
    title: '마라톤 빌드업',
    weeks: '주',
    subtitleTemplate: '원본 {tier} 플랜 · {weeks}주 빌드업',
    startsOnTemplate: '빌드업은 {date}에 시작합니다.',
    lowVolumeNoteTemplate:
      '원본 {originalTier} 마라톤 빌드업을 표시 중입니다. 주간 훈련량이 {tier}에 가깝다면 장거리주나 마라톤 페이스 세션 대신 평일 이지런 시간을 줄이세요.',
    longRunScalingNoteTemplate:
      '장거리주는 예상 마라톤 완주 시간에 맞춰 최대 {peak}까지 늘어나며, 상한은 3시간입니다.',
    longRunPeak180Label: '180분(3시간)',
    longRunPeakMinTemplate: '{peakMin}분',
    shortenedBuildLabel: '단축 훈련 계획',
    weekHoursPillTemplate: '~{hours}시간',
  },
  de: {
    mpSteadyTemplate:
      '{wuCd} min Einlaufen + {dist} im aktuellen Marathontempo + {wuCd} min Auslaufen',
    title: 'Marathon-Aufbau',
    weeks: 'Wo.',
    subtitleTemplate: 'Originalplan {tier} · {weeks}-Wochen-Aufbau',
    startsOnTemplate: 'Aufbau startet am {date}.',
    lowVolumeNoteTemplate:
      'Angezeigt wird der originale {originalTier}-Marathonplan. Wenn du eher {tier} trainierst, kürze lockere Läufe unter der Woche statt langer Läufe oder Marathontempo-Einheiten.',
    longRunScalingNoteTemplate:
      'Lange Läufe steigern sich auf bis zu {peak} entsprechend deiner geschätzten Marathonzeit, begrenzt auf 3 h.',
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Verkürzter Plan',
    weekHoursPillTemplate: '~{hours} h',
  },
  fr: {
    mpSteadyTemplate:
      '{wuCd} min échauffement + {dist} à allure marathon actuelle + {wuCd} min retour au calme',
    title: 'Plan marathon',
    weeks: 'sem.',
    subtitleTemplate: 'Plan original {tier} · {weeks} semaines',
    startsOnTemplate: 'Le plan commence le {date}.',
    lowVolumeNoteTemplate:
      "Affichage du plan marathon original {originalTier}. Si tu t'entraînes plutôt autour de {tier}, raccourcis les footings en semaine plutôt que les sorties longues ou séances à allure marathon.",
    longRunScalingNoteTemplate:
      "Les sorties longues montent jusqu'à {peak} selon ton temps estimé au marathon, plafonnées à 3 h.",
    longRunPeak180Label: '180 min (3 h)',
    longRunPeakMinTemplate: '{peakMin} min',
    shortenedBuildLabel: 'Plan raccourci',
    weekHoursPillTemplate: '~{hours} h',
  },
};

export function getMarathonBuildClientCopy(
  locale: Locale,
): MarathonBuildClientCopy {
  const templates = {
    ...MARATHON_BUILD_CLIENT_TEMPLATES.en,
    ...MARATHON_BUILD_CLIENT_TEMPLATES[locale],
  };
  const labels: Record<string, string> = {
    ...marathonBuildEn,
    ...marathonBuildCopy[locale],
  };
  return {
    ...templates,
    labels,
    timed: {
      ...timedMarathonCopy.en,
      ...timedMarathonCopy[locale],
    },
  };
}
