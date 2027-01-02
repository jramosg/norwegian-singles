import type { Locale } from '../types';

export interface RaceInputPageCopy {
  kicker: string;
  paceTitle: string;
  short: string;
  medium: string;
  long: string;
  easy: string;
  sampleTitle: string;
  sampleIntro: string;
  equivalentsTitle: string;
  equivalentsIntro: string;
  nearbyTitle: string;
  ctaTitle: string;
  ctaIntro: string;
  planCta: string;
  formTitle: string;
  total: string;
  recovery: string;
  rest: string;
  easyRun: string;
  doubleEasy: string;
  active: string;
}

export const raceInputPageCopy: Record<Locale, RaceInputPageCopy> = {
  en: {
    kicker: 'Pre-built race input',
    paceTitle: 'Training paces',
    short: '3-min reps',
    medium: '6-min reps',
    long: '10-min reps',
    easy: 'Easy pace',
    sampleTitle: 'Sample week at 6 hours',
    sampleIntro:
      'Start with this 6-hour week. Keep the quality days controlled and use the easy days for recovery.',
    equivalentsTitle: 'Equivalent race performances',
    equivalentsIntro:
      'Race equivalents from the same fitness estimate. Treat them as a range for planning.',
    nearbyTitle: 'Browse nearby times',
    ctaTitle: 'Want your exact plan?',
    ctaIntro:
      'Start from this race input, change the weekly hours, add a marathon date if needed, or enter your exact recent result.',
    planCta: 'Open 6 h/week plan',
    formTitle: 'Calculate another race result',
    total: 'total',
    recovery: 'recovery',
    rest: 'Rest',
    easyRun: 'Easy run',
    doubleEasy: 'Two easy runs',
    active: 'Current page',
  },
  it: {
    kicker: 'Esempio da un tempo di gara',
    paceTitle: 'Ritmi di allenamento',
    short: 'Ripetute di 3 min',
    medium: 'Ripetute di 6 min',
    long: 'Ripetute di 10 min',
    easy: 'Ritmo lento',
    sampleTitle: 'Esempio di settimana da 6 ore',
    sampleIntro:
      "Inizia da questa settimana di 6 ore. Controlla l'intensità nelle sedute di qualità e sfrutta le corse lente per recuperare.",
    equivalentsTitle: 'Prestazioni equivalenti in gara',
    equivalentsIntro:
      'Prestazioni equivalenti ricavate dalla stessa stima della forma. Usale come riferimento per pianificare.',
    nearbyTitle: 'Esplora i tempi vicini',
    ctaTitle: 'Vuoi un piano su misura?',
    ctaIntro:
      'Parti da questo tempo di gara, modifica le ore settimanali, aggiungi una data di maratona se serve oppure inserisci il tuo risultato recente esatto.',
    planCta: 'Apri il piano da 6 h/settimana',
    formTitle: 'Calcola i ritmi da un altro risultato',
    total: 'totali',
    recovery: 'recupero',
    rest: 'Riposo',
    easyRun: 'Corsa lenta',
    doubleEasy: 'Due corse lente',
    active: 'Pagina attuale',
  },
  'pt-BR': {
    kicker: 'Exemplo com tempo de prova',
    paceTitle: 'Ritmos de treino',
    short: 'Repetições de 3 min',
    medium: 'Repetições de 6 min',
    long: 'Repetições de 10 min',
    easy: 'Ritmo leve',
    sampleTitle: 'Exemplo de semana com 6 horas',
    sampleIntro:
      'Comece com esta semana de 6 horas. Controle a intensidade nos treinos de qualidade e use os dias leves para se recuperar.',
    equivalentsTitle: 'Desempenhos equivalentes em provas',
    equivalentsIntro:
      'Desempenhos equivalentes calculados a partir do mesmo condicionamento estimado. Use como referência para planejar.',
    nearbyTitle: 'Veja tempos próximos',
    ctaTitle: 'Quer um plano com seus ritmos?',
    ctaIntro:
      'Use este tempo de prova como ponto de partida, ajuste as horas semanais, adicione a data da maratona se quiser ou informe seu resultado recente exato.',
    planCta: 'Abrir plano de 6 h/semana',
    formTitle: 'Calcular ritmos com outro resultado',
    total: 'no total',
    recovery: 'recuperação',
    rest: 'Descanso',
    easyRun: 'Rodagem leve',
    doubleEasy: 'Duas rodagens leves',
    active: 'Página atual',
  },
  es: {
    kicker: 'Marca ya calculada',
    paceTitle: 'Ritmos de entrenamiento',
    short: 'Rep. 3 min',
    medium: 'Rep. 6 min',
    long: 'Rep. 10 min',
    easy: 'Ritmo fácil',
    sampleTitle: 'Semana ejemplo de 6 horas',
    sampleIntro:
      'Empieza con esta semana de 6 horas. Mantén controlados los días de calidad y usa los rodajes para recuperar.',
    equivalentsTitle: 'Marcas equivalentes',
    equivalentsIntro:
      'Equivalencias desde la misma estimación de forma. Úsalas como rango para planificar.',
    nearbyTitle: 'Ver marcas cercanas',
    ctaTitle: '¿Quieres tu plan exacto?',
    ctaIntro:
      'Empieza desde esta marca, cambia las horas semanales, añade fecha de maratón si hace falta o introduce tu resultado exacto.',
    planCta: 'Abrir plan de 6 h/semana',
    formTitle: 'Calcular otra marca',
    total: 'total',
    recovery: 'recuperación',
    rest: 'Descanso',
    easyRun: 'Rodaje fácil',
    doubleEasy: 'Dos rodajes fáciles',
    active: 'Página actual',
  },
  ko: {
    kicker: '미리 계산된 레이스 기록',
    paceTitle: '훈련 페이스',
    short: '3분 반복',
    medium: '6분 반복',
    long: '10분 반복',
    easy: '이지 페이스',
    sampleTitle: '주 6시간 예시 주간',
    sampleIntro:
      '실전적인 시작점으로 사용하세요. 퀄리티 데이는 통제하고 이지런은 회복을 지키는 역할을 해야 합니다.',
    equivalentsTitle: '동등한 레이스 기록',
    equivalentsIntro:
      '같은 체력 추정치에서 계산한 대략적인 레이스 환산 기록입니다. 정확한 예측보다 맥락으로 보세요.',
    nearbyTitle: '가까운 기록 보기',
    ctaTitle: '정확한 플랜이 필요하신가요?',
    ctaIntro:
      '이 기록에서 시작해 주간 시간을 바꾸고, 필요하면 마라톤 날짜를 추가하거나 실제 최근 기록을 입력하세요.',
    planCta: '주 6시간 플랜 열기',
    formTitle: '다른 기록 계산하기',
    total: '전체',
    recovery: '회복',
    rest: '휴식',
    easyRun: '이지런',
    doubleEasy: '이지런 2회',
    active: '현재 페이지',
  },
  de: {
    kicker: 'Vorberechnete Renn-Eingabe',
    paceTitle: 'Trainingspaces',
    short: '3-min-Intervalle',
    medium: '6-min-Intervalle',
    long: '10-min-Intervalle',
    easy: 'Lockeres Tempo',
    sampleTitle: 'Beispielwoche mit 6 Stunden',
    sampleIntro:
      'Starte mit dieser 6-Stunden-Woche. Halte die Qualitätstage kontrolliert und nutze die lockeren Tage zur Erholung.',
    equivalentsTitle: 'Gleichwertige Rennleistungen',
    equivalentsIntro:
      'Renn-Äquivalente aus derselben Formschätzung. Betrachte sie als Bereich für die Planung.',
    nearbyTitle: 'Nahe Zeiten durchsuchen',
    ctaTitle: 'Willst du deinen exakten Plan?',
    ctaIntro:
      'Starte mit dieser Renn-Eingabe, ändere die Wochenstunden, füge bei Bedarf ein Marathon-Datum hinzu oder gib dein genaues Ergebnis ein.',
    planCta: '6-h/Woche-Plan öffnen',
    formTitle: 'Anderes Rennergebnis berechnen',
    total: 'gesamt',
    recovery: 'Pause',
    rest: 'Ruhe',
    easyRun: 'Lockerer Lauf',
    doubleEasy: 'Zwei lockere Läufe',
    active: 'Aktuelle Seite',
  },
  fr: {
    kicker: 'Temps de course pré-calculé',
    paceTitle: "Allures d'entraînement",
    short: 'Répét. 3 min',
    medium: 'Répét. 6 min',
    long: 'Répét. 10 min',
    easy: 'Allure facile',
    sampleTitle: 'Semaine type de 6 heures',
    sampleIntro:
      'Commence par cette semaine de 6 heures. Garde les jours de qualité sous contrôle et utilise les jours faciles pour récupérer.',
    equivalentsTitle: 'Performances de course équivalentes',
    equivalentsIntro:
      'Équivalences de course issues de la même estimation de forme. À considérer comme une fourchette pour planifier.',
    nearbyTitle: 'Parcourir les temps proches',
    ctaTitle: 'Tu veux ton plan exact ?',
    ctaIntro:
      'Pars de ce temps de course, change les heures hebdomadaires, ajoute une date de marathon si besoin ou saisis ton résultat exact.',
    planCta: 'Ouvrir le plan 6 h/semaine',
    formTitle: 'Calculer un autre résultat',
    total: 'total',
    recovery: 'récupération',
    rest: 'Repos',
    easyRun: 'Footing facile',
    doubleEasy: 'Deux footings faciles',
    active: 'Page actuelle',
  },
};
