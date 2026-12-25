import type { Locale } from '../types';

export interface ConditionsTranslations {
  pillLabel: string;
  pillAriaLabel: string;
  drawerTitle: string;
  metricUnits: string;
  imperialUnits: string;
  unitSystemAria: string;
  slowerBadge: string;
  seaLevelBadge: string;
  reset: string;
  resetAria: string;
  temperature: string;
  dewPoint: string;
  dewPointShort: string;
  humidity: string;
  moistureModeAria: string;
  altitude: string;
  seaLevelPace: string;
}

export const CONDITIONS_I18N: Record<Locale, ConditionsTranslations> = {
  en: {
    pillLabel: 'Conditions',
    pillAriaLabel: 'Toggle training conditions',
    drawerTitle: 'Training conditions',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Condition units',
    slowerBadge: '+{pct}% slower',
    seaLevelBadge: 'Sea level',
    reset: 'Reset',
    resetAria: 'Reset to sea level',
    temperature: 'Temperature',
    dewPoint: 'Dew point',
    dewPointShort: 'Dew pt',
    humidity: 'Humidity',
    moistureModeAria: 'Moisture input mode',
    altitude: 'Altitude',
    seaLevelPace: '{pace} sea level',
  },
  es: {
    pillLabel: 'Condiciones',
    pillAriaLabel: 'Mostrar u ocultar condiciones de entrenamiento',
    drawerTitle: 'Condiciones de entrenamiento',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Unidades de condiciones',
    slowerBadge: '+{pct}% más lento',
    seaLevelBadge: 'Nivel del mar',
    reset: 'Restablecer',
    resetAria: 'Restablecer al nivel del mar',
    temperature: 'Temperatura',
    dewPoint: 'Punto de rocío',
    dewPointShort: 'Rocío',
    humidity: 'Humedad',
    moistureModeAria: 'Modo de humedad',
    altitude: 'Altitud',
    seaLevelPace: '{pace} nivel del mar',
  },
  ko: {
    pillLabel: '환경 조건',
    pillAriaLabel: '훈련 환경 조건 열기/닫기',
    drawerTitle: '훈련 환경 조건',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: '환경 조건 단위',
    slowerBadge: '+{pct}% 느림',
    seaLevelBadge: '해수면 기준',
    reset: '초기화',
    resetAria: '해수면 기준으로 초기화',
    temperature: '기온',
    dewPoint: '이슬점',
    dewPointShort: '이슬점',
    humidity: '습도',
    moistureModeAria: '습도 입력 방식',
    altitude: '고도',
    seaLevelPace: '해수면 {pace}',
  },
  de: {
    pillLabel: 'Bedingungen',
    pillAriaLabel: 'Trainingsbedingungen ein- oder ausblenden',
    drawerTitle: 'Trainingsbedingungen',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Einheiten der Bedingungen',
    slowerBadge: '+{pct}% langsamer',
    seaLevelBadge: 'Meereshöhe',
    reset: 'Zurücksetzen',
    resetAria: 'Auf Meereshöhe zurücksetzen',
    temperature: 'Temperatur',
    dewPoint: 'Taupunkt',
    dewPointShort: 'Taupunkt',
    humidity: 'Luftfeuchte',
    moistureModeAria: 'Feuchtigkeitsmodus',
    altitude: 'Höhe',
    seaLevelPace: '{pace} Meereshöhe',
  },
  fr: {
    pillLabel: 'Conditions',
    pillAriaLabel: 'Afficher ou masquer les conditions',
    drawerTitle: "Conditions d'entraînement",
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Unités des conditions',
    slowerBadge: '+{pct}% plus lent',
    seaLevelBadge: 'Niveau de la mer',
    reset: 'Réinitialiser',
    resetAria: 'Réinitialiser au niveau de la mer',
    temperature: 'Température',
    dewPoint: 'Point de rosée',
    dewPointShort: 'Rosée',
    humidity: 'Humidité',
    moistureModeAria: "Mode d'humidité",
    altitude: 'Altitude',
    seaLevelPace: '{pace} niveau mer',
  },
  it: {
    pillLabel: 'Condizioni',
    pillAriaLabel: 'Mostra o nascondi condizioni di allenamento',
    drawerTitle: 'Condizioni di allenamento',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Unità delle condizioni',
    slowerBadge: '+{pct}% più lento',
    seaLevelBadge: 'Livello del mare',
    reset: 'Ripristina',
    resetAria: 'Ripristina al livello del mare',
    temperature: 'Temperatura',
    dewPoint: 'Punto di rugiada',
    dewPointShort: 'Rugiada',
    humidity: 'Umidità',
    moistureModeAria: 'Modalità umidità',
    altitude: 'Altitudine',
    seaLevelPace: '{pace} livello mare',
  },
  'pt-BR': {
    pillLabel: 'Condições',
    pillAriaLabel: 'Alternar condições de treino',
    drawerTitle: 'Condições de treino',
    metricUnits: '°C · m',
    imperialUnits: '°F · ft',
    unitSystemAria: 'Unidades das condições',
    slowerBadge: '+{pct}% mais lento',
    seaLevelBadge: 'Nível do mar',
    reset: 'Redefinir',
    resetAria: 'Redefinir para nível do mar',
    temperature: 'Temperatura',
    dewPoint: 'Ponto de orvalho',
    dewPointShort: 'Orvalho',
    humidity: 'Umidade',
    moistureModeAria: 'Modo de umidade',
    altitude: 'Altitude',
    seaLevelPace: '{pace} nível do mar',
  },
};

export function getConditionsTranslations(
  locale: Locale,
): ConditionsTranslations {
  return CONDITIONS_I18N[locale];
}
