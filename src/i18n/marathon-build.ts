import type { Locale } from '../types';
import {
  formatBuildDistance,
  type MBMarathonSpecificDay,
} from '../lib/marathon-build';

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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100 % des Marathontempos, progressiv ohne Pause. 25 min Einlaufen + 10 min Auslaufen.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% del ritmo maratona, in progressione senza pause. 25 min di riscaldamento + 10 min di defaticamento.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% do ritmo de maratona, em progressão sem pausa. 25 min de aquecimento + 10 min de desaquecimento.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% ritmo maratón progresivo sin pausa. 25 min calentamiento + 10 min enfriamiento.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100% MP 점진적 빌드, 휴식 없음. 25분 워밍업 + 10분 쿨다운.',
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
  '92→93→100% MP progressive, no rest. 25 min WU + 10 min CD.':
    '92→93→100 % allure marathon progressif sans pause. 25 min échauffement + 10 min retour au calme.',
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
  startsScaled: (date: string, tierLabel: string) => string;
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
  const map: Record<Locale, MarathonBuildUICopy> = {
    en: {
      title: 'Marathon Build',
      weeks: 'wks',
      subtitle: (tierLabel, totalWeeks) =>
        `Scaled to ${tierLabel} plan · ${totalWeeks}-week build`,
      startsScaled: (date, tierLabel) =>
        `Build starts ${date}. Easy and long runs are scaled to match your ${tierLabel} tier.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Shortened ${totalWeeks}-week build starting ${startDate} — key marathon-pace sessions and taper are preserved, scaled to your ${tierLabel} tier.`
          : `Shortened ${totalWeeks}-week build ending on race day — key marathon-pace sessions and taper are preserved, scaled to your ${tierLabel} tier.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'en')} h`,
    },
    it: {
      title: 'Preparazione alla maratona',
      weeks: 'sett.',
      subtitle: (tierLabel, totalWeeks) =>
        `Adattato al piano ${tierLabel} · ${totalWeeks} settimane`,
      startsScaled: (date, tierLabel) =>
        `La preparazione inizia il ${date}. Corse lente e lunghi sono adattati al tuo livello ${tierLabel}.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Preparazione ridotta di ${totalWeeks} settimane dal ${startDate}: sedute chiave a ritmo maratona e scarico mantenuti, adattati a ${tierLabel}.`
          : `Preparazione ridotta di ${totalWeeks} settimane fino alla gara: sedute chiave a ritmo maratona e scarico mantenuti, adattati a ${tierLabel}.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'it')} h`,
    },
    'pt-BR': {
      title: 'Preparação para maratona',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Escalado para o plano ${tierLabel} · ${totalWeeks} semanas`,
      startsScaled: (date, tierLabel) =>
        `A preparação começa em ${date}. Corridas leves e longões ajustados ao seu nível ${tierLabel}.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Preparação encurtada de ${totalWeeks} semanas começando em ${startDate} — treinos-chave de ritmo de maratona e polimento preservados para ${tierLabel}.`
          : `Preparação encurtada de ${totalWeeks} semanas até a prova — treinos-chave de ritmo de maratona e polimento preservados para ${tierLabel}.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'pt-BR')} h`,
    },
    es: {
      title: 'Preparación Maratón',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Escalado al plan ${tierLabel} · ${totalWeeks} semanas`,
      startsScaled: (date, tierLabel) =>
        `La preparación empieza el ${date}. Rodajes suaves y tiradas largas escalados a tu nivel ${tierLabel}.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Preparación reducida de ${totalWeeks} semanas desde el ${startDate}: se mantienen las sesiones clave a ritmo maratón y el tapering, escalados a ${tierLabel}.`
          : `Preparación reducida de ${totalWeeks} semanas hasta el día de carrera: se mantienen las sesiones clave a ritmo maratón y el tapering, escalados a ${tierLabel}.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'es')} h`,
    },
    ko: {
      title: '마라톤 빌드업',
      weeks: '주',
      subtitle: (tierLabel, totalWeeks) =>
        `${tierLabel} 플랜 맞춤 · ${totalWeeks}주 빌드업`,
      startsScaled: (date, tierLabel) =>
        `빌드업은 ${date}에 시작합니다. 이지런과 장거리주가 ${tierLabel} 볼륨에 맞춰 조정되었습니다.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `${startDate} 시작 ${totalWeeks}주 단축 빌드업 — 핵심 마라톤 페이스 세션과 테이퍼가 유지되며 ${tierLabel} 볼륨에 맞춰 조정되었습니다.`
          : `레이스일까지 ${totalWeeks}주 단축 빌드업 — 핵심 마라톤 페이스 세션과 테이퍼가 유지되며 ${tierLabel} 볼륨에 맞춰 조정되었습니다.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'ko')}시간`,
    },
    de: {
      title: 'Marathon-Aufbau',
      weeks: 'Wo.',
      subtitle: (tierLabel, totalWeeks) =>
        `Skaliert auf ${tierLabel} · ${totalWeeks}-Wochen-Aufbau`,
      startsScaled: (date, tierLabel) =>
        `Aufbau startet am ${date}. Lockere und lange Läufe sind auf dein ${tierLabel}-Volumen skaliert.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Verkürzter ${totalWeeks}-Wochen-Aufbau ab ${startDate} — zentrale Marathontempo-Einheiten und Taper bleiben erhalten, skaliert auf ${tierLabel}.`
          : `Verkürzter ${totalWeeks}-Wochen-Aufbau bis zum Renntag — zentrale Marathontempo-Einheiten und Taper bleiben erhalten, skaliert auf ${tierLabel}.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'de')} h`,
    },
    fr: {
      title: 'Plan marathon',
      weeks: 'sem.',
      subtitle: (tierLabel, totalWeeks) =>
        `Adapté au plan ${tierLabel} · ${totalWeeks} semaines`,
      startsScaled: (date, tierLabel) =>
        `Le plan commence le ${date}. Les sorties faciles et longues sont adaptées à ton volume ${tierLabel}.`,
      shortenedBanner: (totalWeeks, tierLabel, startDate) =>
        startDate
          ? `Plan raccourci de ${totalWeeks} semaines dès le ${startDate} — les séances clés à allure marathon et l'affûtage sont conservés, adaptés à ${tierLabel}.`
          : `Plan raccourci de ${totalWeeks} semaines jusqu'au jour de course — les séances clés à allure marathon et l'affûtage sont conservés, adaptés à ${tierLabel}.`,
      weekHoursPill: (hours) => `~${formatDecimalHours(hours, 'fr')} h`,
    },
  };
  return map[locale];
}
