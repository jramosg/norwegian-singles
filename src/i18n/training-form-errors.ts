import type { Distance, Locale, RaceDistance, Unit } from '../types';
import type { PlanValidationErrorCode } from '../lib/race-validation';

const DISTANCE_TIME_EXAMPLES: Record<Distance, { fast: string; slow: string }> =
  {
    '42K': { fast: '3:00:00', slow: '4:00:00' },
    '21K': { fast: '1:25:00', slow: '1:50:00' },
    '15K': { fast: '1:00:00', slow: '1:15:00' },
    '10K': { fast: '38:00', slow: '50:00' },
    '5K': { fast: '18:30', slow: '24:00' },
    '2MI': { fast: '11:30', slow: '15:30' },
    '3200M': { fast: '11:30', slow: '15:30' },
    '3K': { fast: '10:30', slow: '14:00' },
    '1MI': { fast: '5:30', slow: '7:30' },
    '1600M': { fast: '5:30', slow: '7:30' },
    '1500M': { fast: '5:00', slow: '7:00' },
  };

const DEFAULT_DISTANCE_LABELS: Record<Distance, Record<Locale, string>> = {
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
    en: 'Half-Marathon',
    it: 'Mezza maratona',
    'pt-BR': 'Meia maratona',
    es: 'Media maratón',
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
  '2MI': {
    en: '2Mi',
    it: '2Mi',
    'pt-BR': '2Mi',
    es: '2 mi',
    ko: '2마일',
    de: '2 mi',
    fr: '2 mi',
  },
  '3200M': {
    en: '3200m',
    it: '3200m',
    'pt-BR': '3200m',
    es: '3200 m',
    ko: '3200m',
    de: '3200 m',
    fr: '3200 m',
  },
  '3K': {
    en: '3K',
    it: '3K',
    'pt-BR': '3K',
    es: '3K',
    ko: '3K',
    de: '3K',
    fr: '3K',
  },
  '1MI': {
    en: '1Mi',
    it: '1Mi',
    'pt-BR': '1Mi',
    es: '1 mi',
    ko: '1마일',
    de: '1 mi',
    fr: '1 mi',
  },
  '1600M': {
    en: '1600m',
    it: '1600m',
    'pt-BR': '1600m',
    es: '1600 m',
    ko: '1600m',
    de: '1600 m',
    fr: '1600 m',
  },
  '1500M': {
    en: '1500m',
    it: '1500m',
    'pt-BR': '1500m',
    es: '1500 m',
    ko: '1500m',
    de: '1500 m',
    fr: '1500 m',
  },
};

interface LocalizedErrorTemplates {
  MISSING_RACE_TIME: string;
  INVALID_RACE_TIME: string;
  RACE_PACE_OUT_OF_RANGE: string;
  RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE: string;
  INVALID_RACE_DISTANCE: string;
  MISSING_THRESHOLD_PACE: string;
  INVALID_THRESHOLD_PACE: string;
  THRESHOLD_PACE_OUT_OF_RANGE: string;
  INVALID_WEEKLY_HOURS: string;
  INVALID_WEEKLY_DISTANCE: string;
  PAST_MARATHON_DATE: string;
}

const THRESHOLD_PACE_EXAMPLES: Record<Unit, { fast: string; slow: string }> = {
  km: { fast: '3:45/km', slow: '5:30/km' },
  mile: { fast: '6:00/mi', slow: '8:50/mi' },
};

const ERROR_MESSAGES: Record<Locale, LocalizedErrorTemplates> = {
  en: {
    MISSING_RACE_TIME: 'Enter a recent race time.',
    INVALID_RACE_TIME: 'Invalid time format. Use mm:ss or h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE: 'Enter a realistic race time for this distance.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Enter a realistic {distance} time (for example, {fast} or {slow}).',
    INVALID_RACE_DISTANCE: 'Enter a valid custom distance.',
    MISSING_THRESHOLD_PACE: 'Enter your threshold pace.',
    INVALID_THRESHOLD_PACE: 'Invalid pace format. Use mm:ss.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Enter a realistic threshold pace (for example, {fast} or {slow}).',
    INVALID_WEEKLY_HOURS: 'Enter between 3.5 and 12 hours per week.',
    INVALID_WEEKLY_DISTANCE: 'Enter between {min} and {max} {unit} per week.',
    PAST_MARATHON_DATE: 'Choose today or a future marathon date.',
  },
  it: {
    MISSING_RACE_TIME: 'Inserisci un tempo di gara recente.',
    INVALID_RACE_TIME: 'Formato del tempo non valido. Usa mm:ss o h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE:
      'Inserisci un tempo di gara realistico per questa distanza.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Inserisci un tempo realistico per {distance} (ad esempio, {fast} o {slow}).',
    INVALID_RACE_DISTANCE: 'Inserisci una distanza personalizzata valida.',
    MISSING_THRESHOLD_PACE: 'Inserisci il tuo ritmo di soglia.',
    INVALID_THRESHOLD_PACE: 'Formato del ritmo non valido. Usa mm:ss.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Inserisci un ritmo di soglia realistico (ad esempio, {fast} o {slow}).',
    INVALID_WEEKLY_HOURS: 'Inserisci tra 3,5 e 12 ore a settimana.',
    INVALID_WEEKLY_DISTANCE: 'Inserisci tra {min} e {max} {unit} a settimana.',
    PAST_MARATHON_DATE:
      'Scegli la data di oggi o una data futura per la maratona.',
  },
  'pt-BR': {
    MISSING_RACE_TIME: 'Informe um tempo de prova recente.',
    INVALID_RACE_TIME: 'Formato de tempo inválido. Use mm:ss ou h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE:
      'Informe um tempo de prova realista para esta distância.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Informe um tempo realista para {distance} (por exemplo, {fast} ou {slow}).',
    INVALID_RACE_DISTANCE: 'Informe uma distância personalizada válida.',
    MISSING_THRESHOLD_PACE: 'Informe seu ritmo de limiar.',
    INVALID_THRESHOLD_PACE: 'Formato de ritmo inválido. Use mm:ss.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Informe um ritmo de limiar realista (por exemplo, {fast} ou {slow}).',
    INVALID_WEEKLY_HOURS: 'Informe entre 3,5 e 12 horas por semana.',
    INVALID_WEEKLY_DISTANCE: 'Informe entre {min} e {max} {unit} por semana.',
    PAST_MARATHON_DATE:
      'Escolha a data de hoje ou uma data futura para a maratona.',
  },
  es: {
    MISSING_RACE_TIME: 'Introduce una marca reciente.',
    INVALID_RACE_TIME: 'Formato de tiempo no válido. Usa mm:ss o h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE: 'Introduce un tiempo realista para esta distancia.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Introduce un tiempo realista para {distance} (por ejemplo, {fast} o {slow}).',
    INVALID_RACE_DISTANCE: 'Introduce una distancia personalizada válida.',
    MISSING_THRESHOLD_PACE: 'Introduce tu ritmo de umbral.',
    INVALID_THRESHOLD_PACE: 'Formato de ritmo no válido. Usa mm:ss.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Introduce un ritmo de umbral realista (por ejemplo, {fast} o {slow}).',
    INVALID_WEEKLY_HOURS: 'Introduce entre 3,5 y 12 horas semanales.',
    INVALID_WEEKLY_DISTANCE: 'Introduce entre {min} y {max} {unit} semanales.',
    PAST_MARATHON_DATE: 'Elige hoy o una fecha futura para el maratón.',
  },
  ko: {
    MISSING_RACE_TIME: '최근 레이스 기록을 입력하세요.',
    INVALID_RACE_TIME:
      '시간 형식이 올바르지 않습니다. mm:ss 또는 h:mm:ss 형식을 사용하세요.',
    RACE_PACE_OUT_OF_RANGE: '이 거리에 맞는 현실적인 레이스 기록을 입력하세요.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      '현실적인 {distance} 기록을 입력하세요(예: {fast} 또는 {slow}).',
    INVALID_RACE_DISTANCE: '올바른 사용자 지정 거리를 입력하세요.',
    MISSING_THRESHOLD_PACE: '역치 페이스를 입력하세요.',
    INVALID_THRESHOLD_PACE:
      '페이스 형식이 올바르지 않습니다. mm:ss 형식을 사용하세요.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      '현실적인 역치 페이스를 입력하세요(예: {fast} 또는 {slow}).',
    INVALID_WEEKLY_HOURS: '주당 3.5시간에서 12시간 사이로 입력하세요.',
    INVALID_WEEKLY_DISTANCE: '주당 {min}~{max} {unit} 사이로 입력하세요.',
    PAST_MARATHON_DATE: '오늘 또는 이후의 마라톤 날짜를 선택하세요.',
  },
  de: {
    MISSING_RACE_TIME: 'Gib eine aktuelle Rennzeit ein.',
    INVALID_RACE_TIME: 'Ungültiges Zeitformat. Verwende mm:ss oder h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE:
      'Gib eine realistische Rennzeit für diese Distanz ein.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Gib eine realistische {distance}-Zeit ein (z. B. {fast} oder {slow}).',
    INVALID_RACE_DISTANCE: 'Gib eine gültige eigene Distanz ein.',
    MISSING_THRESHOLD_PACE: 'Gib deine Schwellenpace ein.',
    INVALID_THRESHOLD_PACE: 'Ungültiges Pace-Format. Verwende mm:ss.',
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Gib eine realistische Schwellenpace ein (z. B. {fast} oder {slow}).',
    INVALID_WEEKLY_HOURS: 'Gib zwischen 3,5 und 12 Stunden pro Woche ein.',
    INVALID_WEEKLY_DISTANCE:
      'Gib zwischen {min} und {max} {unit} pro Woche ein.',
    PAST_MARATHON_DATE: 'Wähle heute oder ein zukünftiges Marathon-Datum.',
  },
  fr: {
    MISSING_RACE_TIME: 'Saisis un temps de course récent.',
    INVALID_RACE_TIME: 'Format de temps invalide. Utilise mm:ss ou h:mm:ss.',
    RACE_PACE_OUT_OF_RANGE:
      'Saisis un temps de course réaliste pour cette distance.',
    RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE:
      'Saisis un temps réaliste pour {distance} (par exemple, {fast} ou {slow}).',
    INVALID_RACE_DISTANCE: 'Saisis une distance personnalisée valide.',
    MISSING_THRESHOLD_PACE: 'Saisis ton allure au seuil.',
    INVALID_THRESHOLD_PACE: "Format d'allure invalide. Utilise mm:ss.",
    THRESHOLD_PACE_OUT_OF_RANGE:
      'Saisis une allure au seuil réaliste (par exemple, {fast} ou {slow}).',
    INVALID_WEEKLY_HOURS: 'Saisis entre 3,5 et 12 heures par semaine.',
    INVALID_WEEKLY_DISTANCE: 'Saisis entre {min} et {max} {unit} par semaine.',
    PAST_MARATHON_DATE: "Choisis aujourd'hui ou une date de marathon future.",
  },
};

export function getTrainingFormErrorMessage(
  code: PlanValidationErrorCode,
  locale: Locale,
  options?: {
    distance?: RaceDistance;
    distanceLabel?: string;
    unit?: Unit;
    minDistance?: number;
    maxDistance?: number;
  },
): string {
  const messages = ERROR_MESSAGES[locale];

  if (code === 'INVALID_WEEKLY_DISTANCE') {
    const unitLabel = options?.unit === 'mile' ? 'mi' : 'km';
    const formatter = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
    });
    const min = formatter.format(options?.minDistance ?? 1);
    const max = formatter.format(options?.maxDistance ?? 200);
    return messages.INVALID_WEEKLY_DISTANCE.replace('{min}', min)
      .replace('{max}', max)
      .replace('{unit}', unitLabel);
  }

  if (code === 'RACE_PACE_OUT_OF_RANGE') {
    const distance = options?.distance;
    if (distance && distance !== 'custom') {
      const examples = DISTANCE_TIME_EXAMPLES[distance];
      const label =
        options?.distanceLabel ?? DEFAULT_DISTANCE_LABELS[distance][locale];
      return messages.RACE_PACE_OUT_OF_RANGE_WITH_EXAMPLE.replace(
        '{distance}',
        label,
      )
        .replace('{fast}', examples.fast)
        .replace('{slow}', examples.slow);
    }
    return messages.RACE_PACE_OUT_OF_RANGE;
  }

  if (code === 'THRESHOLD_PACE_OUT_OF_RANGE') {
    const examples = THRESHOLD_PACE_EXAMPLES[options?.unit ?? 'km'];
    return messages.THRESHOLD_PACE_OUT_OF_RANGE.replace(
      '{fast}',
      examples.fast,
    ).replace('{slow}', examples.slow);
  }

  return messages[code];
}
