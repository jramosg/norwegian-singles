import type { Locale, TuneUpRaceDistance } from '../types';
import {
  formatBuildDistance,
  type MBMarathonSpecificDay,
} from '../lib/marathon-build';
import type { TuneUpValidationError } from '../lib/marathon-tuneups';

/** Localized labels for the marathon build across all seven supported locales. */
const marathonBuildEn: Record<string, string> = {
  'Base Build': 'Base Build',
  'Parkrun Week': 'Parkrun Week',
  'Key Session': 'Key Session',
  Deload: 'Deload',
  'Peak Build': 'Peak Build',
  '5K Tune-up': '5K Tune-up',
  '10K Tune-up': '10K Tune-up',
  '15K Tune-up': '15K Tune-up',
  'Half Marathon Tune-up': 'Half Marathon Tune-up',
  'MP Introduction': 'MP Introduction',
  'Race Prep': 'Race Prep',
  'Taper & Race': 'Taper & Race',
  Parkrun: 'Parkrun',
  '5K Race': '5K Race',
  '10K Race': '10K Race',
  '15K Race': '15K Race',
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
  '5K Tune-up': '5K-Vorbereitungsrennen',
  '10K Tune-up': '10K-Vorbereitungsrennen',
  '15K Tune-up': '15K-Vorbereitungsrennen',
  'Half Marathon Tune-up': 'Halbmarathon-Vorbereitungsrennen',
  'MP Introduction': 'Einstieg ins Marathontempo',
  'Race Prep': 'Wettkampfvorbereitung',
  'Taper & Race': 'Taper und Wettkampf',
  Parkrun: 'Parkrun',
  '5K Race': '5K-Wettkampf',
  '10K Race': '10K-Wettkampf',
  '15K Race': '15K-Wettkampf',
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
  '5K Tune-up': 'Gara di preparazione sui 5 km',
  '10K Tune-up': 'Gara di preparazione sui 10 km',
  '15K Tune-up': 'Gara di preparazione sui 15 km',
  'Half Marathon Tune-up': 'Mezza maratona di preparazione',
  'MP Introduction': 'Introduzione al ritmo maratona',
  'Race Prep': 'Preparazione alla gara',
  'Taper & Race': 'Scarico e gara',
  Parkrun: 'Parkrun',
  '5K Race': 'Gara di 5 km',
  '10K Race': 'Gara di 10 km',
  '15K Race': 'Gara di 15 km',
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
  '5K Tune-up': 'Prova preparatória de 5 km',
  '10K Tune-up': 'Prova preparatória de 10 km',
  '15K Tune-up': 'Prova preparatória de 15 km',
  'Half Marathon Tune-up': 'Meia maratona preparatória',
  'MP Introduction': 'Introdução ao ritmo de maratona',
  'Race Prep': 'Preparação para a prova',
  'Taper & Race': 'Polimento e prova',
  Parkrun: 'Parkrun',
  '5K Race': 'Prova de 5 km',
  '10K Race': 'Prova de 10 km',
  '15K Race': 'Prova de 15 km',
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
  '5K Tune-up': 'Carrera preparatoria 5K',
  '10K Tune-up': 'Carrera preparatoria 10K',
  '15K Tune-up': 'Carrera preparatoria 15K',
  'Half Marathon Tune-up': 'Media maratón preparatoria',
  'MP Introduction': 'Introducción al ritmo maratón',
  'Race Prep': 'Preparación de carrera',
  'Taper & Race': 'Tapering y carrera',
  Parkrun: 'Parkrun',
  '5K Race': 'Carrera 5K',
  '10K Race': 'Carrera 10K',
  '15K Race': 'Carrera 15K',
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
  '5K Tune-up': '5K 점검 레이스',
  '10K Tune-up': '10K 점검 레이스',
  '15K Tune-up': '15K 점검 레이스',
  'Half Marathon Tune-up': '하프 마라톤 점검 레이스',
  'MP Introduction': '마라톤 페이스 도입',
  'Race Prep': '레이스 준비',
  'Taper & Race': '테이퍼 및 레이스',
  Parkrun: '파크런',
  '5K Race': '5K 레이스',
  '10K Race': '10K 레이스',
  '15K Race': '15K 레이스',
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
  '5K Tune-up': 'Course préparatoire 5 km',
  '10K Tune-up': 'Course préparatoire 10 km',
  '15K Tune-up': 'Course préparatoire 15 km',
  'Half Marathon Tune-up': 'Semi-marathon préparatoire',
  'MP Introduction': 'Introduction allure marathon',
  'Race Prep': 'Préparation course',
  'Taper & Race': 'Affûtage et course',
  Parkrun: 'Parkrun',
  '5K Race': 'Course 5 km',
  '10K Race': 'Course 10 km',
  '15K Race': 'Course 15 km',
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

export interface MarathonTuneUpUICopy {
  heading: string;
  summaryDefault: (count: number) => string;
  summarySkipped: string;
  summaryCustom: (count: number) => string;
  editButton: string;
  addRaceShort: string;
  doneButton: string;
  skipAllButton: string;
  restoreDefaultsButton: string;
  addRaceButton: string;
  removeRaceAria: (raceName: string, date: string) => string;
  distanceLabel: string;
  dateLabel: string;
  emptySkipped: string;
  emptyShortened: string;
  priorHint: string;
  priorTag: string;
  daysBeforeTag: (days: number) => string;
  distances: Record<TuneUpRaceDistance, string>;
  errors: Record<TuneUpValidationError, string>;
  warningsTitle: string;
  warningTaperConflict: (raceName: string, days: number) => string;
  warningCloseToMarathon: (raceName: string, days: number) => string;
  warningRacesTooClose: (first: string, second: string, days: number) => string;
}

export const marathonTuneUpCopy: Record<Locale, MarathonTuneUpUICopy> = {
  en: {
    heading: 'Optional tune-up races',
    summaryDefault: (count) =>
      count === 0
        ? 'No tune-up races in this build'
        : `Book schedule · ${count} ${count === 1 ? 'race' : 'races'}`,
    summarySkipped: 'Skipped · regular training',
    summaryCustom: (count) =>
      `${count} custom ${count === 1 ? 'race' : 'races'}`,
    editButton: 'Edit races',
    addRaceShort: 'Add race',
    doneButton: 'Done',
    skipAllButton: 'Skip all',
    restoreDefaultsButton: 'Book defaults',
    addRaceButton: 'Add race',
    removeRaceAria: (raceName, date) => `Remove ${raceName} on ${date}`,
    distanceLabel: 'Distance',
    dateLabel: 'Race date',
    emptySkipped:
      'All tune-up races are skipped. Regular workouts and long runs replace race days and recovery.',
    emptyShortened:
      'No tune-up races fall in this shortened build. Add a race date, or add a race from the week before Week 1 to include recovery days.',
    priorHint:
      'You can enter a race up to 7 days before Week 1 to schedule its recovery days.',
    priorTag: 'Prior race · Week 1 recovery',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} ${days === 7 ? 'wk' : 'wks'} out`
        : `${days} ${days === 1 ? 'day' : 'days'} out`,
    distances: {
      parkrun: 'Parkrun (5K)',
      '5K': '5K',
      '10K': '10K',
      '15K': '15K',
      '21K': 'Half Marathon',
    },
    errors: {
      invalid_date: 'Choose a valid race date.',
      on_or_after_marathon: 'Tune-up races must be before marathon race day.',
      too_early:
        'Choose a date inside this build or up to 7 days before Week 1.',
      duplicate_date: 'A tune-up race is already scheduled on that date.',
      max_races: 'You can add up to 8 tune-up races.',
    },
    warningsTitle: 'Tune-up race spacing',
    warningTaperConflict: (raceName, days) =>
      `${raceName} is ${days} ${days === 1 ? 'day' : 'days'} before the marathon. Racing in marathon week disrupts your taper. Skip it or move it earlier.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} is ${days} days before the marathon. That leaves less recovery before race day. Run it as a controlled effort or move it earlier.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} and ${second} are ${days} ${days === 1 ? 'day' : 'days'} apart. Hard workouts between them are converted to easy running, but recovery will be tight.`,
  },
  es: {
    heading: 'Carreras preparatorias opcionales',
    summaryDefault: (count) =>
      count === 0
        ? 'Sin carreras preparatorias en este plan'
        : `Plan del libro · ${count} ${count === 1 ? 'carrera' : 'carreras'}`,
    summarySkipped: 'Omitidas · entrenamiento normal',
    summaryCustom: (count) =>
      `${count} ${count === 1 ? 'carrera personalizada' : 'carreras personalizadas'}`,
    editButton: 'Editar carreras',
    addRaceShort: 'Añadir carrera',
    doneButton: 'Listo',
    skipAllButton: 'Omitir todas',
    restoreDefaultsButton: 'Plan del libro',
    addRaceButton: 'Añadir carrera',
    removeRaceAria: (raceName, date) => `Quitar ${raceName} del ${date}`,
    distanceLabel: 'Distancia',
    dateLabel: 'Fecha de carrera',
    emptySkipped:
      'Se han omitido todas las carreras preparatorias. Los entrenamientos habituales y las tiradas largas sustituyen los días de carrera y recuperación.',
    emptyShortened:
      'Ninguna carrera preparatoria cae dentro de este plan abreviado. Añade una fecha o incluye una carrera de la semana anterior a la Semana 1 para programar su recuperación.',
    priorHint:
      'Puedes añadir una carrera hasta 7 días antes de la Semana 1 para incluir sus días de recuperación.',
    priorTag: 'Carrera previa · recup. Semana 1',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} sem. antes`
        : `${days} ${days === 1 ? 'día' : 'días'} antes`,
    distances: {
      parkrun: 'Parkrun (5K)',
      '5K': '5K',
      '10K': '10K',
      '15K': '15K',
      '21K': 'Media maratón',
    },
    errors: {
      invalid_date: 'Elige una fecha válida.',
      on_or_after_marathon:
        'Las carreras preparatorias deben ser antes del día del maratón.',
      too_early:
        'Elige una fecha dentro de este plan o hasta 7 días antes de la Semana 1.',
      duplicate_date: 'Ya hay una carrera preparatoria en esa fecha.',
      max_races: 'Puedes añadir hasta 8 carreras preparatorias.',
    },
    warningsTitle: 'Separación entre carreras',
    warningTaperConflict: (raceName, days) =>
      `${raceName} cae ${days} ${days === 1 ? 'día' : 'días'} antes del maratón. Competir en la semana del maratón altera el tapering. Omítela o adelántala.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} cae ${days} días antes del maratón. Deja menos margen de recuperación antes de la carrera. Córrela controlada o adelántala.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} y ${second} están a ${days} ${days === 1 ? 'día' : 'días'} de distancia. Las sesiones exigentes intermedias pasan a rodaje suave, pero la recuperación será justa.`,
  },
  de: {
    heading: 'Optionale Vorbereitungsrennen',
    summaryDefault: (count) =>
      count === 0
        ? 'Keine Vorbereitungsrennen in diesem Plan'
        : `Buchplan · ${count} ${count === 1 ? 'Rennen' : 'Rennen'}`,
    summarySkipped: 'Übersprungen · reguläres Training',
    summaryCustom: (count) =>
      `${count} eigene ${count === 1 ? 'Wettkampf' : 'Wettkämpfe'}`,
    editButton: 'Rennen bearbeiten',
    addRaceShort: 'Rennen hinzufügen',
    doneButton: 'Fertig',
    skipAllButton: 'Alle überspringen',
    restoreDefaultsButton: 'Buch-Standard',
    addRaceButton: 'Rennen hinzufügen',
    removeRaceAria: (raceName, date) => `${raceName} am ${date} entfernen`,
    distanceLabel: 'Distanz',
    dateLabel: 'Renndatum',
    emptySkipped:
      'Alle Vorbereitungsrennen sind übersprungen. Reguläre Einheiten und lange Läufe ersetzen Renntage und Erholung.',
    emptyShortened:
      'In diesen verkürzten Plan fällt kein Vorbereitungsrennen. Füge ein Renndatum hinzu oder trag ein Rennen aus der Woche vor Woche 1 ein, um Erholungstage einzuplanen.',
    priorHint:
      'Du kannst ein Rennen bis zu 7 Tage vor Woche 1 eintragen, um die Erholungstage zu berücksichtigen.',
    priorTag: 'Vorheriges Rennen · Erholung Wo. 1',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} Wo. vorher`
        : `${days} ${days === 1 ? 'Tag' : 'Tage'} vorher`,
    distances: {
      parkrun: 'Parkrun (5 km)',
      '5K': '5 km',
      '10K': '10 km',
      '15K': '15 km',
      '21K': 'Halbmarathon',
    },
    errors: {
      invalid_date: 'Wähle ein gültiges Datum.',
      on_or_after_marathon:
        'Vorbereitungsrennen müssen vor dem Marathon-Tag liegen.',
      too_early:
        'Wähle ein Datum innerhalb des Plans oder bis zu 7 Tage vor Woche 1.',
      duplicate_date: 'An diesem Datum ist bereits ein Rennen eingetragen.',
      max_races: 'Du kannst bis zu 8 Vorbereitungsrennen eintragen.',
    },
    warningsTitle: 'Abstand der Vorbereitungsrennen',
    warningTaperConflict: (raceName, days) =>
      `${raceName} liegt ${days} ${days === 1 ? 'Tag' : 'Tage'} vor dem Marathon. Ein Wettkampf in der Marathonwoche stört das Taper. Überspring ihn oder verleg ihn nach vorn.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} liegt ${days} Tage vor dem Marathon. Das lässt weniger Erholung bis zum Renntag. Lauf ihn kontrolliert oder verleg ihn nach vorn.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} und ${second} liegen ${days} ${days === 1 ? 'Tag' : 'Tage'} auseinander. Harte Einheiten dazwischen werden zu lockeren Läufen, die Erholung bleibt knapp.`,
  },
  fr: {
    heading: 'Courses préparatoires optionnelles',
    summaryDefault: (count) =>
      count === 0
        ? 'Aucune course préparatoire dans ce plan'
        : `Plan du livre · ${count} ${count === 1 ? 'course' : 'courses'}`,
    summarySkipped: 'Ignorées · entraînement habituel',
    summaryCustom: (count) =>
      `${count} ${count === 1 ? 'course personnalisée' : 'courses personnalisées'}`,
    editButton: 'Modifier les courses',
    addRaceShort: 'Ajouter une course',
    doneButton: 'Terminé',
    skipAllButton: 'Tout ignorer',
    restoreDefaultsButton: 'Plan du livre',
    addRaceButton: 'Ajouter une course',
    removeRaceAria: (raceName, date) => `Supprimer ${raceName} le ${date}`,
    distanceLabel: 'Distance',
    dateLabel: 'Date de course',
    emptySkipped:
      'Toutes les courses préparatoires sont ignorées. Les séances habituelles et sorties longues remplacent les jours de course et de récupération.',
    emptyShortened:
      'Aucune course préparatoire ne tombe dans ce plan raccourci. Ajoute une date, ou indique une course de la semaine précédant la Semaine 1 pour conserver sa récupération.',
    priorHint:
      "Tu peux indiquer une course jusqu'à 7 jours avant la Semaine 1 pour planifier sa récupération.",
    priorTag: 'Course récente · récup. Sem. 1',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} sem. avant`
        : `${days} ${days === 1 ? 'jour' : 'jours'} avant`,
    distances: {
      parkrun: 'Parkrun (5 km)',
      '5K': '5 km',
      '10K': '10 km',
      '15K': '15 km',
      '21K': 'Semi-marathon',
    },
    errors: {
      invalid_date: 'Choisis une date de course valide.',
      on_or_after_marathon:
        'Les courses préparatoires doivent avoir lieu avant le marathon.',
      too_early:
        "Choisis une date dans ce plan ou jusqu'à 7 jours avant la Semaine 1.",
      duplicate_date: 'Une course préparatoire est déjà prévue à cette date.',
      max_races: "Tu peux ajouter jusqu'à 8 courses préparatoires.",
    },
    warningsTitle: 'Espacement des courses',
    warningTaperConflict: (raceName, days) =>
      `${raceName} a lieu ${days} ${days === 1 ? 'jour' : 'jours'} avant le marathon. Courir pendant la semaine du marathon perturbe l'affûtage. Ignore-la ou avance-la.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} a lieu ${days} jours avant le marathon. Cela laisse moins de récupération avant le jour J. Cours-la en contrôle ou avance-la.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} et ${second} sont espacées de ${days} ${days === 1 ? 'jour' : 'jours'}. Les séances intenses entre elles deviennent faciles, mais la récupération reste courte.`,
  },
  it: {
    heading: 'Gare di preparazione facoltative',
    summaryDefault: (count) =>
      count === 0
        ? 'Nessuna gara di preparazione in questo piano'
        : `Piano del libro · ${count} ${count === 1 ? 'gara' : 'gare'}`,
    summarySkipped: 'Saltate · allenamento regolare',
    summaryCustom: (count) =>
      `${count} ${count === 1 ? 'gara personalizzata' : 'gare personalizzate'}`,
    editButton: 'Modifica gare',
    addRaceShort: 'Aggiungi gara',
    doneButton: 'Fatto',
    skipAllButton: 'Salta tutte',
    restoreDefaultsButton: 'Piano del libro',
    addRaceButton: 'Aggiungi gara',
    removeRaceAria: (raceName, date) => `Rimuovi ${raceName} del ${date}`,
    distanceLabel: 'Distanza',
    dateLabel: 'Data gara',
    emptySkipped:
      'Tutte le gare di preparazione sono saltate. Gli allenamenti regolari e i lunghi sostituiscono gare e recupero.',
    emptyShortened:
      'Nessuna gara di preparazione rientra in questa preparazione ridotta. Aggiungi una data o inserisci una gara della settimana prima della Settimana 1 per includere il recupero.',
    priorHint:
      'Puoi inserire una gara fino a 7 giorni prima della Settimana 1 per programmare il recupero.',
    priorTag: 'Gara recente · rec. Sett. 1',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} sett. prima`
        : `${days} ${days === 1 ? 'giorno' : 'giorni'} prima`,
    distances: {
      parkrun: 'Parkrun (5 km)',
      '5K': '5 km',
      '10K': '10 km',
      '15K': '15 km',
      '21K': 'Mezza maratona',
    },
    errors: {
      invalid_date: 'Scegli una data valida.',
      on_or_after_marathon:
        'Le gare di preparazione devono essere prima del giorno della maratona.',
      too_early:
        'Scegli una data in questo piano o fino a 7 giorni prima della Settimana 1.',
      duplicate_date: 'Esiste già una gara di preparazione in questa data.',
      max_races: 'Puoi aggiungere fino a 8 gare di preparazione.',
    },
    warningsTitle: 'Distanza tra le gare',
    warningTaperConflict: (raceName, days) =>
      `${raceName} è a ${days} ${days === 1 ? 'giorno' : 'giorni'} dalla maratona. Gareggiare nella settimana della maratona disturba lo scarico. Saltala o anticipala.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} è a ${days} giorni dalla maratona. Lascia meno recupero prima della gara. Corri in controllo o anticipala.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} e ${second} sono a ${days} ${days === 1 ? 'giorno' : 'giorni'} di distanza. Le sedute impegnative intermedie diventano corse lente, ma il recupero sarà stretto.`,
  },
  'pt-BR': {
    heading: 'Provas preparatórias opcionais',
    summaryDefault: (count) =>
      count === 0
        ? 'Sem provas preparatórias neste plano'
        : `Plano do livro · ${count} ${count === 1 ? 'prova' : 'provas'}`,
    summarySkipped: 'Puladas · treino regular',
    summaryCustom: (count) =>
      `${count} ${count === 1 ? 'prova personalizada' : 'provas personalizadas'}`,
    editButton: 'Editar provas',
    addRaceShort: 'Adicionar prova',
    doneButton: 'Concluir',
    skipAllButton: 'Pular todas',
    restoreDefaultsButton: 'Padrão do livro',
    addRaceButton: 'Adicionar prova',
    removeRaceAria: (raceName, date) => `Remover ${raceName} em ${date}`,
    distanceLabel: 'Distância',
    dateLabel: 'Data da prova',
    emptySkipped:
      'Todas as provas preparatórias foram puladas. Treinos regulares e longões substituem os dias de prova e recuperação.',
    emptyShortened:
      'Nenhuma prova preparatória cai nesta preparação reduzida. Adicione uma data ou inclua uma prova da semana anterior à Semana 1 para manter os dias de recuperação.',
    priorHint:
      'Você pode informar uma prova até 7 dias antes da Semana 1 para incluir a recuperação.',
    priorTag: 'Prova anterior · recup. Sem. 1',
    daysBeforeTag: (days) =>
      days % 7 === 0
        ? `${days / 7} sem. antes`
        : `${days} ${days === 1 ? 'dia' : 'dias'} antes`,
    distances: {
      parkrun: 'Parkrun (5 km)',
      '5K': '5 km',
      '10K': '10 km',
      '15K': '15 km',
      '21K': 'Meia maratona',
    },
    errors: {
      invalid_date: 'Escolha uma data válida.',
      on_or_after_marathon:
        'As provas preparatórias devem acontecer antes do dia da maratona.',
      too_early:
        'Escolha uma data dentro deste plano ou até 7 dias antes da Semana 1.',
      duplicate_date: 'Já existe uma prova preparatória nessa data.',
      max_races: 'Você pode adicionar até 8 provas preparatórias.',
    },
    warningsTitle: 'Espaçamento das provas',
    warningTaperConflict: (raceName, days) =>
      `${raceName} está a ${days} ${days === 1 ? 'dia' : 'dias'} da maratona. Competir na semana da maratona atrapalha o polimento. Pule ou antecipe a prova.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName} está a ${days} dias da maratona. Isso reduz o tempo de recuperação antes da prova. Corra sob controle ou antecipe.`,
    warningRacesTooClose: (first, second, days) =>
      `${first} e ${second} têm ${days} ${days === 1 ? 'dia' : 'dias'} de intervalo. Os treinos fortes entre elas viram corridas leves, mas a recuperação fica curta.`,
  },
  ko: {
    heading: '선택 점검 레이스',
    summaryDefault: (count) =>
      count === 0
        ? '이 일정에 포함된 점검 레이스 없음'
        : `책 기본 일정 · ${count}개 레이스`,
    summarySkipped: '건너뜀 · 일반 훈련',
    summaryCustom: (count) => `사용자 설정 레이스 ${count}개`,
    editButton: '레이스 편집',
    addRaceShort: '레이스 추가',
    doneButton: '완료',
    skipAllButton: '모두 건너뛰기',
    restoreDefaultsButton: '책 기본값',
    addRaceButton: '레이스 추가',
    removeRaceAria: (raceName, date) => `${date} ${raceName} 삭제`,
    distanceLabel: '거리',
    dateLabel: '레이스 날짜',
    emptySkipped:
      '모든 점검 레이스를 건너뛰었습니다. 레이스와 회복일 대신 일반 훈련과 장거리주가 배치됩니다.',
    emptyShortened:
      '이 단축 일정에는 기본 점검 레이스가 없습니다. 레이스 날짜를 추가하거나, 1주차 직전 주에 뛴 레이스를 입력해 회복일을 반영하세요.',
    priorHint:
      '1주차 시작 최대 7일 전 레이스를 입력하면 1주차에 회복일이 반영됩니다.',
    priorTag: '직전 레이스 · 1주차 회복',
    daysBeforeTag: (days) =>
      days % 7 === 0 ? `${days / 7}주 전` : `${days}일 전`,
    distances: {
      parkrun: '파크런 (5K)',
      '5K': '5K',
      '10K': '10K',
      '15K': '15K',
      '21K': '하프 마라톤',
    },
    errors: {
      invalid_date: '올바른 날짜를 선택하세요.',
      on_or_after_marathon: '점검 레이스는 마라톤 당일보다 앞서야 합니다.',
      too_early: '훈련 기간 안이나 1주차 시작 7일 전 이후 날짜를 선택하세요.',
      duplicate_date: '같은 날짜에 이미 점검 레이스가 있습니다.',
      max_races: '점검 레이스는 최대 8개까지 추가할 수 있습니다.',
    },
    warningsTitle: '점검 레이스 간격',
    warningTaperConflict: (raceName, days) =>
      `${raceName}이 마라톤 ${days}일 전입니다. 마라톤 주간 레이스는 테이퍼를 방해합니다. 건너뛰거나 일정을 앞당기세요.`,
    warningCloseToMarathon: (raceName, days) =>
      `${raceName}이 마라톤 ${days}일 전입니다. 대회 전 회복 시간이 부족할 수 있습니다. 무리하지 않고 달리거나 앞당기세요.`,
    warningRacesTooClose: (first, second, days) =>
      `${first}과 ${second}의 간격이 ${days}일입니다. 사이의 강훈련은 이지런으로 바뀌지만 회복 여유가 적습니다.`,
  },
};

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
