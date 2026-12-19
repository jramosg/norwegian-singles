import type { Locale } from '../types';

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

/** Localized labels for the free 15-week marathon build. */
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
  Exclude<Locale, 'en'>,
  Record<MarathonBuildKey, string>
> = {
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
