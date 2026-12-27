import type { Locale } from '../types';
import { getSeoPageByEnglishSlug } from '../lib/seo-pages';

export const METHODOLOGY_GUIDE_SLUG = 'nsm-training-method' as const;

export interface MethodologySectionCopy {
  notesList: [string, string, string, string];
  guideCtaLabel: string;
}

export const methodologySectionCopy: Record<Locale, MethodologySectionCopy> = {
  en: {
    notesList: [
      'Short recoveries (60s) to maintain elevated lactate state',
      'Recovery: standing, walking or very easy jog',
      'Quality work = 20-25% of weekly volume',
      'Easy runs: extremely easy, ≤70% max HR',
    ],
    guideCtaLabel: 'Read the complete NSM method guide',
  },
  it: {
    notesList: [
      'Recuperi brevi (60 s) per mantenere elevato il lattato',
      'Recupero da fermo, camminando o correndo molto lentamente',
      'Lavoro di qualità = 20-25% del volume settimanale',
      'Corse lente: molto facili, ≤70% della FC massima',
    ],
    guideCtaLabel: 'Leggi la guida completa al metodo NSM',
  },
  'pt-BR': {
    notesList: [
      'Recuperações curtas (60 s) para manter o lactato elevado',
      'Recuperação parado, caminhando ou trotando bem leve',
      'Trabalho de qualidade = 20-25% do volume semanal',
      'Rodagens leves: bem leves, ≤70% da FC máxima',
    ],
    guideCtaLabel: 'Leia o guia completo do método NSM',
  },
  es: {
    notesList: [
      'Recuperaciones cortas (60s) para mantener el lactato elevado',
      'Recuperación: de pie, caminando o trote muy suave',
      'Trabajo de calidad = 20-25% del volumen semanal',
      'Rodajes fáciles: muy suaves, ≤70% FC máx',
    ],
    guideCtaLabel: 'Leer la guía completa del método NSM',
  },
  ko: {
    notesList: [
      '짧은 회복(60초)으로 젖산이 약간 높은 상태 유지',
      '회복은 서 있기, 걷기 또는 아주 가벼운 조깅',
      '품질 훈련은 주간 볼륨의 20-25%',
      '이지런은 매우 편하게, 최대 심박의 70% 이하',
    ],
    guideCtaLabel: 'NSM 훈련법 전체 가이드 보기',
  },
  de: {
    notesList: [
      'Kurze Pausen (60 s), um den leicht erhöhten Laktatzustand zu halten',
      'Pause: stehen, gehen oder sehr lockerer Trab',
      'Qualitätsarbeit = 20-25 % des Wochenumfangs',
      'Lockere Läufe: extrem locker, ≤70 % der maximalen HF',
    ],
    guideCtaLabel: 'Den vollständigen NSM-Leitfaden lesen',
  },
  fr: {
    notesList: [
      'Récupérations courtes (60 s) pour garder un lactate légèrement élevé',
      'Récupération : debout, en marchant ou en trottinant très doucement',
      'Travail de qualité = 20-25 % du volume hebdomadaire',
      'Footings faciles : très lents, ≤70 % de la FC max',
    ],
    guideCtaLabel: 'Lire le guide complet de la méthode NSM',
  },
};

export function getMethodologyGuideLink(locale: Locale): {
  href: string;
  label: string;
} {
  const page = getSeoPageByEnglishSlug(locale, METHODOLOGY_GUIDE_SLUG);
  if (!page) {
    throw new Error(
      `Missing SEO page for englishSlug="${METHODOLOGY_GUIDE_SLUG}" in locale="${locale}"`,
    );
  }
  return {
    href: `/${locale}/${page.slug}/`,
    label: methodologySectionCopy[locale].guideCtaLabel,
  };
}
