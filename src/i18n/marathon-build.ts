import type { Locale } from '../types';
import {
  formatBuildDistance,
  type MBMarathonSpecificDay,
} from '../lib/marathon-build';

export const MARATHON_BUILD_KEYS = [
  'Base Build',
  'Parkrun Week',
  'Key Session',
  'Deload',
  'Peak Build',
  '10K Tune-up',
  'Half Marathon Tune-up',
  'MP Introduction',
  'Race Prep',
  'Taper & Race',
  'Parkrun',
  '10K Race',
  'Half Marathon',
  'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.',
] as const;

export type MarathonBuildKey = (typeof MARATHON_BUILD_KEYS)[number];

/** Localized labels for the marathon build across all seven supported locales. */
const marathonBuildEn: Record<MarathonBuildKey, string> = {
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
  Parkrun: 'Parkrun',
  '10K Race': '10K Race',
  'Half Marathon': 'Half Marathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min WU + 10 km @ current MP + 25 min CD',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Goal MP with 2 min rests. 30 min WU + 30 min CD.',
};

const marathonBuildEs: Record<MarathonBuildKey, string> = {
  'Base Build': 'Construcción de base',
  'Parkrun Week': 'Semana de parkrun',
  'Key Session': 'Sesión clave',
  Deload: 'Semana de descarga',
  'Peak Build': 'Pico de carga',
  '10K Tune-up': '10K de puesta a punto',
  'Half Marathon Tune-up': 'Media maratón de puesta a punto',
  'MP Introduction': 'Introducción al ritmo maratón',
  'Race Prep': 'Preparación de carrera',
  'Taper & Race': 'Tapering y carrera',
  Parkrun: 'Parkrun',
  '10K Race': 'Carrera 10K',
  'Half Marathon': 'Media Maratón',
  Marathon: 'Maratón',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min calent. + 10 km a ritmo maratón actual + 25 min enfr.',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100 % del ritmo maratón en progresión, sin pausa. 25 min calent. + 10 min enfr.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo maratón objetivo con pausas de 2 min. 30 min calent. + 30 min enfr.',
};

const marathonBuildKo: Record<MarathonBuildKey, string> = {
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
  Parkrun: '파크런',
  '10K Race': '10K 레이스',
  'Half Marathon': '하프 마라톤',
  Marathon: '마라톤',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '워밍업 25분 + 현재 MP로 10 km + 쿨다운 25분',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    'MP 92→93→100% 빌드업, 휴식 없음. 워밍업 25분 + 쿨다운 10분.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    '목표 MP, 2분 회복. 워밍업 30분 + 쿨다운 30분.',
};

const marathonBuildDe: Record<MarathonBuildKey, string> = {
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
  Parkrun: 'Parkrun',
  '10K Race': '10K-Wettkampf',
  'Half Marathon': 'Halbmarathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min Einlaufen + 10 km im aktuellen Marathontempo + 25 min Auslaufen',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100 % des Marathontempos, progressiv ohne Pause. 25 min Einlaufen + 10 min Auslaufen.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Marathon-Zieltempo mit 2 min Pause. 30 min Einlaufen + 30 min Auslaufen.',
};

const marathonBuildFr: Record<MarathonBuildKey, string> = {
  'Base Build': 'Construction de base',
  'Parkrun Week': 'Semaine de parkrun',
  'Key Session': 'Séance clé',
  Deload: 'Semaine d’allègement',
  'Peak Build': 'Pic de charge',
  '10K Tune-up': '10 km de préparation',
  'Half Marathon Tune-up': 'Semi-marathon de préparation',
  'MP Introduction': 'Introduction à l’allure marathon',
  'Race Prep': 'Préparation de course',
  'Taper & Race': 'Affûtage et course',
  Parkrun: 'Parkrun',
  '10K Race': 'Course 10 km',
  'Half Marathon': 'Semi-marathon',
  Marathon: 'Marathon',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min d’échauffement + 10 km à l’allure marathon actuelle + 25 min de retour au calme',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100 % de l’allure marathon en progression, sans récupération. 25 min d’échauffement + 10 min de retour au calme.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Allure marathon cible avec 2 min de récupération. 30 min d’échauffement + 30 min de retour au calme.',
};

const marathonBuildIt: Record<MarathonBuildKey, string> = {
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
  Parkrun: 'Parkrun',
  '10K Race': 'Gara di 10 km',
  'Half Marathon': 'Mezza maratona',
  Marathon: 'Maratona',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min di riscaldamento + 10 km al ritmo maratona attuale + 25 min di defaticamento',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% del ritmo maratona, in progressione senza pause. 25 min di riscaldamento + 10 min di defaticamento.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo maratona obiettivo con 2 min di recupero. 30 min di riscaldamento + 30 min di defaticamento.',
};

const marathonBuildPtBr: Record<MarathonBuildKey, string> = {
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
  Parkrun: 'Parkrun',
  '10K Race': 'Prova de 10 km',
  'Half Marathon': 'Meia maratona',
  Marathon: 'Maratona',
  '25 min WU + 10 km @ current MP + 25 min CD':
    '25 min de aquecimento + 10 km no ritmo atual de maratona + 25 min de desaquecimento',
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% do ritmo de maratona, em progressão sem pausa. 25 min de aquecimento + 10 min de desaquecimento.',
  'Goal MP with 2 min rests. 30 min WU + 30 min CD.':
    'Ritmo-alvo de maratona com 2 min de recuperação. 30 min de aquecimento + 30 min de desaquecimento.',
};

export const marathonBuildCopy: Record<
  Locale,
  Record<MarathonBuildKey, string>
> = {
  en: marathonBuildEn,
  es: marathonBuildEs,
  ko: marathonBuildKo,
  de: marathonBuildDe,
  fr: marathonBuildFr,
  it: marathonBuildIt,
  'pt-BR': marathonBuildPtBr,
};

export function localizeMarathonBuildText(
  text: string,
  locale: Locale,
): string {
  if (locale === 'en') return text;
  const table = marathonBuildCopy[locale] as Record<string, string>;
  return table[text] ?? text;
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
): string | undefined {
  if (!day.paceNote) return undefined;
  if (day.warmupCooldownMin !== undefined && day.reps === 1) {
    const wuCd = Math.round(day.warmupCooldownMin / 2);
    const dist = formatBuildDistance(day.distanceM, unit, false);
    return mpSteadyTemplates[locale](wuCd, dist);
  }
  return localizeMarathonBuildText(day.paceNote, locale);
}

export interface MarathonBuildUICopy {
  title: string;
  weeks: string;
  subtitle: (tierLabel: string, totalWeeks: number) => string;
  originalSubtitle: (originalTierLabel: string, totalWeeks: number) => string;
  startsScaled: (date: string, tierLabel: string) => string;
  volumeNote: (tierLabel: string) => string;
  viewingOriginalNotice: (
    originalTierLabel: string,
    tierLabel: string,
  ) => string;
  viewOriginalPlan: (originalTierLabel: string) => string;
  backToScaledPlan: (tierLabel: string) => string;
  shortenedBanner: (
    totalWeeks: number,
    tierLabel: string,
    startDate?: string,
  ) => string;
  weekHoursPill: (hours: number) => string;
}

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
    (totalWeeks, tierLabel, startDate) => {
      const length = new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'week',
        unitDisplay: 'long',
      }).format(totalWeeks);
      return [label, length, tierLabel, startDate].filter(Boolean).join(' · ');
    };
  const map: Record<Locale, MarathonBuildUICopy> = {
    en: {
      title: 'Marathon Build',
      weeks: 'wks',
      subtitle: (tierLabel, totalWeeks) =>
        `Scaled to ${tierLabel} plan · ${totalWeeks}-week build`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Original ${originalTierLabel} plan · ${totalWeeks}-week build`,
      startsScaled: (date, tierLabel) =>
        `Build starts ${date}. Easy and long runs are scaled to match your ${tierLabel} tier.`,
      volumeNote: (tierLabel) =>
        `Marathon training may require more weekly volume than ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Showing the original ${originalTierLabel} marathon plan. Marathon training may require more time than your ${tierLabel} tier.`,
      viewOriginalPlan: (originalTierLabel) =>
        `View original ${originalTierLabel} plan`,
      backToScaledPlan: (tierLabel) => `Back to ${tierLabel} plan`,
      shortenedBanner: shortBuild('Shortened build'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'en')} h`,
    },
    it: {
      title: 'Preparazione alla maratona',
      weeks: 'sett.',
      subtitle: (tierLabel, totalWeeks) =>
        `Adattato al piano ${tierLabel} · ${totalWeeks} settimane`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Piano originale ${originalTierLabel} · ${totalWeeks} settimane`,
      startsScaled: (date, tierLabel) =>
        `La preparazione inizia il ${date}. Corse lente e lunghi sono adattati al tuo livello ${tierLabel}.`,
      volumeNote: (tierLabel) =>
        `Preparare una maratona può richiedere più volume settimanale di ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Stai vedendo il piano maratona originale da ${originalTierLabel}. Una maratona può richiedere più tempo del tuo livello ${tierLabel}.`,
      viewOriginalPlan: (originalTierLabel) =>
        `Vedi piano originale ${originalTierLabel}`,
      backToScaledPlan: (tierLabel) => `Torna al piano ${tierLabel}`,
      shortenedBanner: shortBuild('Preparazione ridotta'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'it')} h`,
    },
    'pt-BR': {
      title: 'Preparação para maratona',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Escalado para o plano ${tierLabel} · ${totalWeeks} semanas`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Plano original ${originalTierLabel} · ${totalWeeks} semanas`,
      startsScaled: (date, tierLabel) =>
        `A preparação começa em ${date}. Corridas leves e longões ajustados ao seu nível ${tierLabel}.`,
      volumeNote: (tierLabel) =>
        `A preparação para maratona pode exigir mais volume semanal do que ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Mostrando o plano original de maratona de ${originalTierLabel}. Uma maratona pode exigir mais tempo do que o seu nível ${tierLabel}.`,
      viewOriginalPlan: (originalTierLabel) =>
        `Ver plano original ${originalTierLabel}`,
      backToScaledPlan: (tierLabel) => `Voltar ao plano ${tierLabel}`,
      shortenedBanner: shortBuild('Preparação reduzida'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'pt-BR')} h`,
    },
    es: {
      title: 'Preparación Maratón',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Escalado al plan ${tierLabel} · ${totalWeeks} semanas`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Plan original ${originalTierLabel} · ${totalWeeks} semanas`,
      startsScaled: (date, tierLabel) =>
        `La preparación empieza el ${date}. Rodajes suaves y tiradas largas escalados a tu nivel ${tierLabel}.`,
      volumeNote: (tierLabel) =>
        `Preparar un maratón puede requerir más volumen semanal que ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Mostrando el plan de maratón original de ${originalTierLabel}. Un maratón puede requerir más tiempo que tu nivel ${tierLabel}.`,
      viewOriginalPlan: (originalTierLabel) =>
        `Ver plan original ${originalTierLabel}`,
      backToScaledPlan: (tierLabel) => `Volver al plan ${tierLabel}`,
      shortenedBanner: shortBuild('Plan abreviado'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'es')} h`,
    },
    ko: {
      title: '마라톤 빌드업',
      weeks: '주',
      subtitle: (tierLabel, totalWeeks) =>
        `${tierLabel} 플랜 맞춤 · ${totalWeeks}주 빌드업`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `원본 ${originalTierLabel} 플랜 · ${totalWeeks}주 빌드업`,
      startsScaled: (date, tierLabel) =>
        `빌드업은 ${date}에 시작합니다. 이지런과 장거리주가 ${tierLabel} 볼륨에 맞춰 조정되었습니다.`,
      volumeNote: (tierLabel) =>
        `마라톤 준비에는 ${tierLabel}보다 더 많은 주간 훈련 시간이 필요할 수 있습니다.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `원본 ${originalTierLabel} 마라톤 플랜을 표시 중입니다. 마라톤은 ${tierLabel} 볼륨보다 더 많은 시간이 필요할 수 있습니다.`,
      viewOriginalPlan: (originalTierLabel) =>
        `원본 ${originalTierLabel} 플랜 보기`,
      backToScaledPlan: (tierLabel) => `${tierLabel} 플랜으로 돌아가기`,
      shortenedBanner: shortBuild('단축 훈련 계획'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'ko')}시간`,
    },
    de: {
      title: 'Marathon-Aufbau',
      weeks: 'Wo.',
      subtitle: (tierLabel, totalWeeks) =>
        `Skaliert auf ${tierLabel} · ${totalWeeks}-Wochen-Aufbau`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Originalplan ${originalTierLabel} · ${totalWeeks}-Wochen-Aufbau`,
      startsScaled: (date, tierLabel) =>
        `Aufbau startet am ${date}. Lockere und lange Läufe sind auf dein ${tierLabel}-Volumen skaliert.`,
      volumeNote: (tierLabel) =>
        `Ein Marathon erfordert unter Umständen mehr Wochenumfang als ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Angezeigt wird der originale ${originalTierLabel}-Marathonplan. Ein Marathon kann mehr Zeit erfordern als dein ${tierLabel}-Volumen.`,
      viewOriginalPlan: (originalTierLabel) =>
        `Originalplan (${originalTierLabel}) ansehen`,
      backToScaledPlan: (tierLabel) => `Zurück zum ${tierLabel}-Plan`,
      shortenedBanner: shortBuild('Verkürzter Plan'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'de')} h`,
    },
    fr: {
      title: 'Plan marathon',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Adapté au plan ${tierLabel} · ${totalWeeks} semaines`,
      originalSubtitle: (originalTierLabel, totalWeeks) =>
        `Plan original ${originalTierLabel} · ${totalWeeks} semaines`,
      startsScaled: (date, tierLabel) =>
        `Le plan commence le ${date}. Les sorties faciles et longues sont adaptées à ton volume ${tierLabel}.`,
      volumeNote: (tierLabel) =>
        `La préparation marathon peut demander plus de volume hebdomadaire que ${tierLabel}.`,
      viewingOriginalNotice: (originalTierLabel, tierLabel) =>
        `Affichage du plan marathon original ${originalTierLabel}. Un marathon peut demander plus de temps que ton volume ${tierLabel}.`,
      viewOriginalPlan: (originalTierLabel) =>
        `Voir le plan original ${originalTierLabel}`,
      backToScaledPlan: (tierLabel) => `Revenir au plan ${tierLabel}`,
      shortenedBanner: shortBuild('Plan raccourci'),
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'fr')} h`,
    },
  };
  return map[locale];
}
