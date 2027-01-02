import { describe, expect, it } from 'vitest';
import type { Locale } from '../../types';
import { locales } from '../../i18n/ui';
import { createSeoStructuredData, getSeoPages } from '../seo-pages';
import { createRaceSeoStructuredData, getRacePages } from '../race-seo-pages';

const EXPECTED_COPY: Record<
  Locale,
  {
    homeLabel: string;
    step1Name: string;
    landingStep1Text: string;
    raceStep1Text: string;
    step2Name: string;
    step2Text: string;
    step3Name: string;
    step3Text: string;
  }
> = {
  en: {
    homeLabel: 'Home',
    step1Name: 'Enter your race time',
    landingStep1Text: 'Add a recent 5K or 10K result.',
    raceStep1Text: 'Add a recent result to confirm these paces.',
    step2Name: 'Choose weekly training hours',
    step2Text: 'Select the weekly volume you can repeat consistently.',
    step3Name: 'Generate paces and plan',
    step3Text: 'Get sub-threshold paces, easy pace, and an NSA/NSM week.',
  },
  es: {
    homeLabel: 'Inicio',
    step1Name: 'Introduce tu marca',
    landingStep1Text: 'Añade una marca reciente de 5K o 10K.',
    raceStep1Text: 'Añade una marca reciente para confirmar los ritmos.',
    step2Name: 'Elige horas semanales',
    step2Text: 'Selecciona el volumen semanal que puedes repetir.',
    step3Name: 'Genera ritmos y plan',
    step3Text: 'Obtén ritmos sub-umbral, ritmo fácil y una semana NSA/NSM.',
  },
  ko: {
    homeLabel: '홈',
    step1Name: '레이스 기록 입력',
    landingStep1Text: '최근 5K 또는 10K 기록을 입력하세요.',
    raceStep1Text: '페이스를 확인할 최근 기록을 입력하세요.',
    step2Name: '주간 훈련 시간 선택',
    step2Text: '꾸준히 반복할 수 있는 주간 볼륨을 선택하세요.',
    step3Name: '페이스와 플랜 생성',
    step3Text: '서브스레숄드 페이스, 이지 페이스, NSA/NSM 주간을 확인하세요.',
  },
  de: {
    homeLabel: 'Start',
    step1Name: 'Gib deine Rennzeit ein',
    landingStep1Text: 'Füge ein aktuelles 5K- oder 10K-Ergebnis hinzu.',
    raceStep1Text:
      'Füge ein aktuelles Ergebnis hinzu, um diese Paces zu bestätigen.',
    step2Name: 'Wähle die Wochenstunden',
    step2Text: 'Wähle den Wochenumfang, den du konstant wiederholen kannst.',
    step3Name: 'Paces und Plan generieren',
    step3Text:
      'Erhalte Sub-Threshold-Paces, lockeres Tempo und eine NSA/NSM-Woche.',
  },
  fr: {
    homeLabel: 'Accueil',
    step1Name: 'Saisis ton temps de course',
    landingStep1Text: 'Ajoute un résultat récent sur 5K ou 10K.',
    raceStep1Text: 'Ajoute un résultat récent pour confirmer ces allures.',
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
    landingStep1Text: 'Aggiungi un risultato recente sui 5 o 10 km.',
    raceStep1Text: 'Aggiungi un risultato recente per verificare questi ritmi.',
    step2Name: 'Scegli le ore di allenamento settimanali',
    step2Text: 'Scegli un volume settimanale che puoi sostenere con costanza.',
    step3Name: 'Genera i ritmi e il piano',
    step3Text:
      'Ottieni i ritmi sotto soglia, il ritmo lento e una settimana NSA / NSM.',
  },
  'pt-BR': {
    homeLabel: 'Início',
    step1Name: 'Informe seu tempo de prova',
    landingStep1Text: 'Informe um resultado recente nos 5 ou 10 km.',
    raceStep1Text: 'Informe um resultado recente para conferir estes ritmos.',
    step2Name: 'Escolha as horas de treino por semana',
    step2Text:
      'Escolha um volume semanal que consiga repetir com consistência.',
    step3Name: 'Gere os ritmos e o plano',
    step3Text:
      'Obtenha os ritmos sub-limiar, o ritmo leve e uma semana NSA / NSM.',
  },
};

describe('SEO structured data builders', () => {
  it.each(locales)(
    'builds BreadcrumbList and HowTo JSON-LD for landing pages in %s',
    (locale) => {
      const page = getSeoPages(locale)[0];
      const expected = EXPECTED_COPY[locale];

      const result = createSeoStructuredData(locale, page);

      expect(result).toEqual([
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: expected.homeLabel,
              item: `https://norwegian-singles.app/${locale}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: page.h1,
              item: `https://norwegian-singles.app/${locale}/${page.slug}`,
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
              name: expected.step1Name,
              text: expected.landingStep1Text,
            },
            {
              '@type': 'HowToStep',
              name: expected.step2Name,
              text: expected.step2Text,
            },
            {
              '@type': 'HowToStep',
              name: expected.step3Name,
              text: expected.step3Text,
            },
          ],
        },
      ]);
    },
  );

  it.each(locales)(
    'builds BreadcrumbList and HowTo JSON-LD for race pages in %s',
    (locale) => {
      const page = getRacePages(locale)[0];
      const expected = EXPECTED_COPY[locale];

      const result = createRaceSeoStructuredData(locale, page);

      expect(result).toEqual([
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: expected.homeLabel,
              item: `https://norwegian-singles.app/${locale}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: page.h1,
              item: `https://norwegian-singles.app/${locale}/${page.slug}`,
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
              name: expected.step1Name,
              text: expected.raceStep1Text,
            },
            {
              '@type': 'HowToStep',
              name: expected.step2Name,
              text: expected.step2Text,
            },
            {
              '@type': 'HowToStep',
              name: expected.step3Name,
              text: expected.step3Text,
            },
          ],
        },
      ]);
    },
  );

  it('differs only in HowToStep[0].text between landing and race variants', () => {
    for (const locale of locales) {
      const landingPage = getSeoPages(locale)[0];
      const racePage = {
        ...getRacePages(locale)[0],
        slug: landingPage.slug,
        h1: landingPage.h1,
        howToName: landingPage.howToName,
        description: landingPage.description,
      };

      const landingData = createSeoStructuredData(locale, landingPage);
      const raceData = createRaceSeoStructuredData(locale, racePage);

      expect(landingData[0]).toEqual(raceData[0]);

      const landingSteps = (
        landingData[1] as { step: Record<string, unknown>[] }
      ).step;
      const raceSteps = (raceData[1] as { step: Record<string, unknown>[] })
        .step;

      expect(landingSteps[0].name).toEqual(raceSteps[0].name);
      expect(landingSteps[0].text).not.toEqual(raceSteps[0].text);
      expect(landingSteps[1]).toEqual(raceSteps[1]);
      expect(landingSteps[2]).toEqual(raceSteps[2]);
    }
  });
});
