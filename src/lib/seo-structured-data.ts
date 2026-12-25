import type { Locale } from '../types';

export type SeoStructuredDataVariant = 'landing' | 'race';

export interface SeoStructuredDataPage {
  slug: string;
  h1: string;
  howToName: string;
  description: string;
}

interface StructuredDataCopy {
  homeLabel: string;
  step1Name: string;
  step1Text: Record<SeoStructuredDataVariant, string>;
  step2Name: string;
  step2Text: string;
  step3Name: string;
  step3Text: string;
}

const SITE = 'https://norwegian-singles.app';

const STRUCTURED_DATA_COPY: Record<Locale, StructuredDataCopy> = {
  en: {
    homeLabel: 'Home',
    step1Name: 'Enter your race time',
    step1Text: {
      landing: 'Add a recent 5K or 10K result.',
      race: 'Add a recent result to confirm these paces.',
    },
    step2Name: 'Choose weekly training hours',
    step2Text: 'Select the weekly volume you can repeat consistently.',
    step3Name: 'Generate paces and plan',
    step3Text: 'Get sub-threshold paces, easy pace, and an NSA/NSM week.',
  },
  es: {
    homeLabel: 'Inicio',
    step1Name: 'Introduce tu marca',
    step1Text: {
      landing: 'Añade una marca reciente de 5K o 10K.',
      race: 'Añade una marca reciente para confirmar los ritmos.',
    },
    step2Name: 'Elige horas semanales',
    step2Text: 'Selecciona el volumen semanal que puedes repetir.',
    step3Name: 'Genera ritmos y plan',
    step3Text: 'Obtén ritmos sub-umbral, ritmo fácil y una semana NSA/NSM.',
  },
  ko: {
    homeLabel: '홈',
    step1Name: '레이스 기록 입력',
    step1Text: {
      landing: '최근 5K 또는 10K 기록을 입력하세요.',
      race: '페이스를 확인할 최근 기록을 입력하세요.',
    },
    step2Name: '주간 훈련 시간 선택',
    step2Text: '꾸준히 반복할 수 있는 주간 볼륨을 선택하세요.',
    step3Name: '페이스와 플랜 생성',
    step3Text: '서브스레숄드 페이스, 이지 페이스, NSA/NSM 주간을 확인하세요.',
  },
  de: {
    homeLabel: 'Start',
    step1Name: 'Gib deine Rennzeit ein',
    step1Text: {
      landing: 'Füge ein aktuelles 5K- oder 10K-Ergebnis hinzu.',
      race: 'Füge ein aktuelles Ergebnis hinzu, um diese Paces zu bestätigen.',
    },
    step2Name: 'Wähle die Wochenstunden',
    step2Text: 'Wähle den Wochenumfang, den du konstant wiederholen kannst.',
    step3Name: 'Paces und Plan generieren',
    step3Text:
      'Erhalte Sub-Threshold-Paces, lockeres Tempo und eine NSA/NSM-Woche.',
  },
  fr: {
    homeLabel: 'Accueil',
    step1Name: 'Saisis ton temps de course',
    step1Text: {
      landing: 'Ajoute un résultat récent sur 5K ou 10K.',
      race: 'Ajoute un résultat récent pour confirmer ces allures.',
    },
    step2Name: 'Choisis tes heures hebdomadaires',
    step2Text:
      'Choisis le volume hebdomadaire que tu peux répéter régulièrement.',
    step3Name: 'Génère les allures et le plan',
    step3Text:
      "Obtiens des allures sous-seuil, l'allure facile et une semaine NSA/NSM.",
  },
  it: {
    homeLabel: 'Home',
    step1Name: 'Inserisci il tuo tempo di gara',
    step1Text: {
      landing: 'Aggiungi un risultato recente sui 5 o 10 km.',
      race: 'Aggiungi un risultato recente per verificare questi ritmi.',
    },
    step2Name: 'Scegli le ore di allenamento settimanali',
    step2Text: 'Scegli un volume settimanale che puoi sostenere con costanza.',
    step3Name: 'Genera i ritmi e il piano',
    step3Text:
      'Ottieni i ritmi sotto soglia, il ritmo lento e una settimana NSA / NSM.',
  },
  'pt-BR': {
    homeLabel: 'Início',
    step1Name: 'Informe seu tempo de prova',
    step1Text: {
      landing: 'Informe um resultado recente nos 5 ou 10 km.',
      race: 'Informe um resultado recente para conferir estes ritmos.',
    },
    step2Name: 'Escolha as horas de treino por semana',
    step2Text:
      'Escolha um volume semanal que consiga repetir com consistência.',
    step3Name: 'Gere os ritmos e o plano',
    step3Text:
      'Obtenha os ritmos sub-limiar, o ritmo leve e uma semana NSA / NSM.',
  },
};

export function buildSeoStructuredData(
  locale: Locale,
  page: SeoStructuredDataPage,
  variant: SeoStructuredDataVariant,
): Record<string, unknown>[] {
  const copy = STRUCTURED_DATA_COPY[locale];
  const url = `${SITE}/${locale}/${page.slug}`;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: copy.homeLabel,
          item: `${SITE}/${locale}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: page.h1,
          item: url,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: page.howToName,
      description: page.description,
      step: [
        {
          '@type': 'HowToStep',
          name: copy.step1Name,
          text: copy.step1Text[variant],
        },
        {
          '@type': 'HowToStep',
          name: copy.step2Name,
          text: copy.step2Text,
        },
        {
          '@type': 'HowToStep',
          name: copy.step3Name,
          text: copy.step3Text,
        },
      ],
    },
  ];
}
