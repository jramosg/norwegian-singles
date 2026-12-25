/**
 * Programmatic SEO pages for common race inputs.
 * Paces are computed at module load time from the NSA pace table.
 */

import type { Distance, Locale } from '../types';
import { DISTANCE_METERS } from '../types';
import { useTranslations } from '../i18n/ui';
import { parseTime, formatPace, formatTime } from './paces';
import {
  getSubTPaces,
  estimate5KFrom10K,
  estimate5KFromHM,
} from './nsa-pace-table';
import { calculateVDOT, calculateTimeFromVDOT } from './vdot';

export type RaceDistKey = '5K' | '10K' | 'HM' | 'marathon';

export interface PaceCardData {
  raceLabel: string;
  rep3min: string;
  rep6min: string;
  rep10min: string;
  easy: string;
  rep3minMi: string;
  rep6minMi: string;
  rep10minMi: string;
  easyMi: string;
}

export interface RaceSeoPage {
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  howToName: string;
  paceCard: PaceCardData;
  distanceKey: RaceDistKey;
  raceDistance: Distance;
  raceTime: string;
  displayTime: string;
  equivalents: RaceEquivalent[];
}

export interface RaceEquivalent {
  distance: Distance;
  label: string;
  time: string;
}

interface RaceEntry {
  distance: RaceDistKey;
  time: string;
}

const RACE_ENTRIES: RaceEntry[] = [
  // 5K
  { distance: '5K', time: '17:00' },
  { distance: '5K', time: '18:00' },
  { distance: '5K', time: '19:00' },
  { distance: '5K', time: '20:00' },
  { distance: '5K', time: '21:00' },
  { distance: '5K', time: '22:00' },
  { distance: '5K', time: '23:00' },
  { distance: '5K', time: '24:00' },
  { distance: '5K', time: '25:00' },
  { distance: '5K', time: '27:00' },
  { distance: '5K', time: '30:00' },
  // 10K
  { distance: '10K', time: '35:00' },
  { distance: '10K', time: '37:00' },
  { distance: '10K', time: '40:00' },
  { distance: '10K', time: '42:00' },
  { distance: '10K', time: '45:00' },
  { distance: '10K', time: '48:00' },
  { distance: '10K', time: '50:00' },
  { distance: '10K', time: '55:00' },
  { distance: '10K', time: '60:00' },
  // Half marathon
  { distance: 'HM', time: '1:20:00' },
  { distance: 'HM', time: '1:25:00' },
  { distance: 'HM', time: '1:30:00' },
  { distance: 'HM', time: '1:35:00' },
  { distance: 'HM', time: '1:40:00' },
  { distance: 'HM', time: '1:45:00' },
  { distance: 'HM', time: '1:50:00' },
  { distance: 'HM', time: '2:00:00' },
  { distance: 'HM', time: '2:15:00' },
  { distance: 'HM', time: '2:30:00' },
  // Marathon
  { distance: 'marathon', time: '3:00:00' },
  { distance: 'marathon', time: '3:15:00' },
  { distance: 'marathon', time: '3:30:00' },
  { distance: 'marathon', time: '3:45:00' },
  { distance: 'marathon', time: '4:00:00' },
  { distance: 'marathon', time: '4:30:00' },
  { distance: 'marathon', time: '5:00:00' },
];

// Strip trailing :00 from h:mm:ss → h:mm for display
function displayTime(time: string): string {
  const parts = time.split(':');
  return parts.length === 3 && parts[2] === '00'
    ? `${parts[0]}:${parts[1]}`
    : time;
}

function timeToSlug(time: string): string {
  return time.replace(/:/g, '-');
}

function compute5KSeconds(d: RaceDistKey, time: string): number {
  const t = parseTime(time);
  if (t === null) throw new Error(`Invalid time: ${time}`);
  switch (d) {
    case '5K':
      return t;
    case '10K':
      return estimate5KFrom10K(t);
    case 'HM':
      return estimate5KFromHM(t);
    case 'marathon': {
      const vdot = calculateVDOT(DISTANCE_METERS['42K'], t);
      return calculateTimeFromVDOT(vdot, DISTANCE_METERS['5K']);
    }
  }
}

function distanceForEntry(distance: RaceDistKey): Distance {
  switch (distance) {
    case '5K':
      return '5K';
    case '10K':
      return '10K';
    case 'HM':
      return '21K';
    case 'marathon':
      return '42K';
  }
}

function equivalentLabels(locale: Locale): Record<Distance, string> {
  if (locale === 'it' || locale === 'pt-BR') {
    const italian = locale === 'it';
    return {
      '42K': 'Maratona',
      '21K': italian ? 'Mezza maratona' : 'Meia maratona',
      '15K': '15K',
      '10K': '10K',
      '5K': '5K',
      '2MI': italian ? '2 miglia' : '2 milhas',
      '3200M': '3200 m',
      '3K': '3K',
      '1MI': italian ? '1 miglio' : '1 milha',
      '1600M': '1600 m',
      '1500M': '1500 m',
    };
  }
  return {
    '42K':
      locale === 'es'
        ? 'Maratón'
        : locale === 'ko'
          ? '마라톤'
          : locale === 'fr'
            ? 'Marathon'
            : 'Marathon',
    '21K':
      locale === 'es'
        ? 'Media maratón'
        : locale === 'ko'
          ? '하프 마라톤'
          : locale === 'de'
            ? 'Halbmarathon'
            : locale === 'fr'
              ? 'Semi-marathon'
              : 'Half marathon',
    '15K': '15K',
    '10K': '10K',
    '5K': '5K',
    '2MI':
      locale === 'fr' ? '2 miles' : locale === 'de' ? '2 Meilen' : '2 miles',
    '3200M': '3200 m',
    '3K': '3K',
    '1MI':
      locale === 'es'
        ? '1 milla'
        : locale === 'ko'
          ? '1마일'
          : locale === 'de'
            ? '1 Meile'
            : locale === 'fr'
              ? '1 mile'
              : '1 mile',
    '1600M': '1600 m',
    '1500M': '1500 m',
  };
}

function buildEquivalents(
  distance: RaceDistKey,
  time: string,
  locale: Locale,
): RaceEquivalent[] {
  const raceDistance = distanceForEntry(distance);
  const parsed = parseTime(time);
  if (parsed === null) throw new Error(`Invalid time: ${time}`);

  const labels = equivalentLabels(locale);
  const vdot = calculateVDOT(DISTANCE_METERS[raceDistance], parsed);
  return (['5K', '10K', '21K', '42K'] as Distance[]).map((d) => ({
    distance: d,
    label: labels[d],
    time: displayTime(
      formatTime(calculateTimeFromVDOT(vdot, DISTANCE_METERS[d])),
    ),
  }));
}

function dualPace(km: string, mi: string): string {
  return `<span class="u-km">${km}</span><span class="u-mi">${mi}</span>`;
}

function buildPage(entry: RaceEntry, locale: Locale): RaceSeoPage {
  const { distance, time } = entry;
  const fiveK = compute5KSeconds(distance, time);
  const paces = getSubTPaces(fiveK);
  const raceDistance = distanceForEntry(distance);
  const equivalents = buildEquivalents(distance, time, locale);

  const r3 = `${formatPace(paces.rep3min, 'km')}/km`;
  const r6 = `${formatPace(paces.rep6min, 'km')}/km`;
  const r10 = `${formatPace(paces.rep10min, 'km')}/km`;
  const ez = `${formatPace(paces.easy, 'km')}/km`;
  const r3Mi = `${formatPace(paces.rep3min, 'mile')}/mi`;
  const r6Mi = `${formatPace(paces.rep6min, 'mile')}/mi`;
  const r10Mi = `${formatPace(paces.rep10min, 'mile')}/mi`;
  const ezMi = `${formatPace(paces.easy, 'mile')}/mi`;
  const r3Dual = dualPace(r3, r3Mi);
  const r6Dual = dualPace(r6, r6Mi);
  const r10Dual = dualPace(r10, r10Mi);
  const ezDual = dualPace(ez, ezMi);
  const dt = displayTime(time);
  const tSlug = timeToSlug(time);

  if (locale === 'it' || locale === 'pt-BR') {
    const italian = locale === 'it';
    const distLabel = equivalentLabels(locale)[raceDistance];
    const distSlug =
      distance === 'HM'
        ? italian
          ? 'mezza-maratona'
          : 'meia-maratona'
        : distance === 'marathon'
          ? 'maratona'
          : distance.toLowerCase();
    const performance = `${distLabel} ${italian ? 'in' : 'em'} ${dt}`;
    const distanceContext = italian
      ? {
          '5K': 'sui 5 km',
          '10K': 'sui 10 km',
          HM: 'sulla mezza maratona',
          marathon: 'sulla maratona',
        }
      : {
          '5K': 'nos 5 km',
          '10K': 'nos 10 km',
          HM: 'na meia maratona',
          marathon: 'na maratona',
        };
    const result = `${dt} ${distanceContext[distance]}`;

    return {
      slug: `${distSlug}-${tSlug}-${italian ? 'ritmi-allenamento' : 'ritmos-treino'}`,
      title: italian
        ? `${performance}: ritmi NSA / NSM | Norwegian Singles`
        : `${performance}: ritmos NSA / NSM | Norwegian Singles`,
      description: italian
        ? `Ritmi NSA / NSM da un tempo di ${result}. Sotto soglia brevi: ${r3} · medi: ${r6} · lunghi: ${r10} · lento: ${ez}.`
        : `Ritmos NSA / NSM para um tempo de ${result}. Sub-limiar curtos: ${r3} · médios: ${r6} · longos: ${r10} · leve: ${ez}.`,
      h1: italian
        ? `Ritmi di allenamento NSA / NSM: ${performance}`
        : `Ritmos de treino NSA / NSM: ${performance}`,
      intro: italian
        ? `Questi <strong>ritmi di allenamento NSA / NSM</strong> si basano su un tempo di ${result}. Le ripetute brevi (3 min) si corrono a ${r3Dual}, quelle medie (6 min) a ${r6Dual} e quelle lunghe (10 min) a ${r10Dual}. La corsa lenta resta intorno a ${ezDual}. Apri il piano di esempio o usa il calcolatore qui sotto per adattare i ritmi al tuo tempo effettivo.`
        : `Estes <strong>ritmos de treino NSA / NSM</strong> se baseiam em um tempo de ${result}. As repetições curtas (3 min) são feitas a ${r3Dual}, as médias (6 min) a ${r6Dual} e as longas (10 min) a ${r10Dual}. A rodagem leve fica em torno de ${ezDual}. Abra o plano de exemplo ou use a calculadora abaixo para ajustar os ritmos ao seu tempo real.`,
      howToName: italian
        ? `Calcolare i ritmi NSA da un tempo di ${result}`
        : `Calcular os ritmos NSA a partir de um tempo de ${result}`,
      paceCard: {
        raceLabel: performance,
        rep3min: r3,
        rep6min: r6,
        rep10min: r10,
        easy: ez,
        rep3minMi: r3Mi,
        rep6minMi: r6Mi,
        rep10minMi: r10Mi,
        easyMi: ezMi,
      },
      distanceKey: distance,
      raceDistance,
      raceTime: time,
      displayTime: dt,
      equivalents,
    };
  }

  if (locale === 'en') {
    const distTitle =
      distance === 'HM'
        ? 'Half Marathon'
        : distance === 'marathon'
          ? 'Marathon'
          : distance;
    const distLabel =
      distance === 'HM'
        ? 'half marathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance;
    const distSlug =
      distance === 'HM'
        ? 'half-marathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance.toLowerCase();

    return {
      slug: `${distSlug}-${tSlug}-training-paces`,
      title: `${dt} ${distTitle} NSA Training Paces: Norwegian Singles`,
      description:
        `NSA / NSM training paces for a ${dt} ${distLabel} runner. ` +
        `Short sub-T: ${r3} · medium: ${r6} · long: ${r10} · easy: ${ez}.`,
      h1: `${dt} ${distLabel} NSA / NSM training paces`,
      intro:
        `These <strong>NSA / NSM training paces</strong> are based on a ` +
        `${dt} ${distLabel}. Short reps (3 min) target ${r3Dual}, medium reps ` +
        `(6 min) ${r6Dual}, long reps (10 min) ${r10Dual}, and easy running stays ` +
        `around ${ezDual}. Open the sample plan or use the calculator below to ` +
        `adjust to your actual time.`,
      howToName: `Calculate NSA training paces from a ${dt} ${distLabel}`,
      paceCard: {
        raceLabel: `${dt} ${distTitle}`,
        rep3min: r3,
        rep6min: r6,
        rep10min: r10,
        easy: ez,
        rep3minMi: r3Mi,
        rep6minMi: r6Mi,
        rep10minMi: r10Mi,
        easyMi: ezMi,
      },
      distanceKey: distance,
      raceDistance,
      raceTime: time,
      displayTime: dt,
      equivalents,
    };
  }

  if (locale === 'ko') {
    const distTitle =
      distance === 'HM'
        ? '하프 마라톤'
        : distance === 'marathon'
          ? '마라톤'
          : distance;
    const distLabel =
      distance === 'HM'
        ? '하프 마라톤'
        : distance === 'marathon'
          ? '마라톤'
          : distance;
    const distSlug =
      distance === 'HM'
        ? 'half-marathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance.toLowerCase();

    return {
      slug: `${distSlug}-${tSlug}-training-paces`,
      title: `${dt} ${distTitle} NSA 훈련 페이스: Norwegian Singles`,
      description:
        `${dt} ${distLabel} 러너를 위한 NSA / NSM 훈련 페이스. ` +
        `짧은 Sub-T: ${r3} · 중간: ${r6} · 긴: ${r10} · 이지: ${ez}.`,
      h1: `${dt} ${distLabel} NSA / NSM 훈련 페이스`,
      intro:
        `이 <strong>NSA / NSM 훈련 페이스</strong>는 ${dt} ` +
        `${distLabel} 기록을 기준으로 계산했습니다. 짧은 반복(3분)은 ` +
        `${r3Dual}, 중간 반복(6분)은 ${r6Dual}, 긴 반복(10분)은 ${r10Dual}, ` +
        `이지런은 약 ${ezDual}입니다. 예시 플랜을 열거나 아래 계산기로 ` +
        `실제 기록에 맞게 조정하세요.`,
      howToName: `${dt} ${distLabel}에서 NSA 훈련 페이스 계산하기`,
      paceCard: {
        raceLabel: `${dt} ${distTitle}`,
        rep3min: r3,
        rep6min: r6,
        rep10min: r10,
        easy: ez,
        rep3minMi: r3Mi,
        rep6minMi: r6Mi,
        rep10minMi: r10Mi,
        easyMi: ezMi,
      },
      distanceKey: distance,
      raceDistance,
      raceTime: time,
      displayTime: dt,
      equivalents,
    };
  }

  if (locale === 'de') {
    const distTitle =
      distance === 'HM'
        ? 'Halbmarathon'
        : distance === 'marathon'
          ? 'Marathon'
          : distance;
    const distLabel =
      distance === 'HM'
        ? 'Halbmarathon'
        : distance === 'marathon'
          ? 'Marathon'
          : distance;
    const distSlug =
      distance === 'HM'
        ? 'halbmarathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance.toLowerCase();

    return {
      slug: `${distSlug}-${tSlug}-trainingspaces`,
      title: `${dt} ${distTitle} NSA Trainingspaces: Norwegian Singles`,
      description:
        `NSA / NSM Trainingspaces für einen ${dt} ${distLabel}-Läufer. ` +
        `Kurze Sub-T: ${r3} · mittlere: ${r6} · lange: ${r10} · locker: ${ez}.`,
      h1: `${dt} ${distLabel} NSA / NSM Trainingspaces`,
      intro:
        `Diese <strong>NSA / NSM Trainingspaces</strong> basieren auf einem ` +
        `${dt} ${distLabel}. Kurze Intervalle (3 min) zielen auf ${r3Dual}, ` +
        `mittlere (6 min) ${r6Dual}, lange (10 min) ${r10Dual}, und lockeres Laufen ` +
        `bleibt um ${ezDual}. Öffne den Beispielplan oder nutze den Rechner ` +
        `unten, um auf deine echte Zeit anzupassen.`,
      howToName: `NSA Trainingspaces aus einem ${dt} ${distLabel} berechnen`,
      paceCard: {
        raceLabel: `${dt} ${distTitle}`,
        rep3min: r3,
        rep6min: r6,
        rep10min: r10,
        easy: ez,
        rep3minMi: r3Mi,
        rep6minMi: r6Mi,
        rep10minMi: r10Mi,
        easyMi: ezMi,
      },
      distanceKey: distance,
      raceDistance,
      raceTime: time,
      displayTime: dt,
      equivalents,
    };
  }

  if (locale === 'fr') {
    const distTitle =
      distance === 'HM'
        ? 'Semi-marathon'
        : distance === 'marathon'
          ? 'Marathon'
          : distance;
    const distLabel =
      distance === 'HM'
        ? 'semi-marathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance;
    const distSlug =
      distance === 'HM'
        ? 'semi-marathon'
        : distance === 'marathon'
          ? 'marathon'
          : distance.toLowerCase();

    return {
      slug: `allures-${distSlug}-${tSlug}`,
      title: `Allures NSA ${distTitle} ${dt} : Norwegian Singles`,
      description:
        `Allures NSA / NSM pour un ${distLabel} en ${dt}. ` +
        `Sous-S court : ${r3} · moyen : ${r6} · long : ${r10} · facile : ${ez}.`,
      h1: `Allures NSA / NSM pour un ${distLabel} en ${dt}`,
      intro:
        `Ces <strong>allures NSA / NSM</strong> sont calculées pour un ` +
        `${distLabel} en ${dt}. Intervalles courts (3 min) à ${r3Dual}, ` +
        `moyens (6 min) à ${r6Dual}, longs (10 min) à ${r10Dual}, et footing facile ` +
        `autour de ${ezDual}. Utilise le calculateur pour ajuster à ton résultat réel.`,
      howToName: `Calculer les allures NSA pour un ${distLabel} en ${dt}`,
      paceCard: {
        raceLabel: `${distTitle} ${dt}`,
        rep3min: r3,
        rep6min: r6,
        rep10min: r10,
        easy: ez,
        rep3minMi: r3Mi,
        rep6minMi: r6Mi,
        rep10minMi: r10Mi,
        easyMi: ezMi,
      },
      distanceKey: distance,
      raceDistance,
      raceTime: time,
      displayTime: dt,
      equivalents,
    };
  }

  // ES
  const distTitle =
    distance === 'HM'
      ? 'Media Maratón'
      : distance === 'marathon'
        ? 'Maratón'
        : distance;
  const distLabel =
    distance === 'HM'
      ? 'media maratón'
      : distance === 'marathon'
        ? 'maratón'
        : distance;
  const distSlug =
    distance === 'HM'
      ? 'media-maraton'
      : distance === 'marathon'
        ? 'maraton'
        : distance.toLowerCase();

  return {
    slug: `ritmos-${distSlug}-${tSlug}`,
    title: `Ritmos NSA ${distTitle} ${dt}: Norwegian Singles`,
    description:
      `Ritmos NSA / NSM para ${distLabel} en ${dt}. ` +
      `Sub-T corto: ${r3} · medio: ${r6} · largo: ${r10} · fácil: ${ez}.`,
    h1: `Ritmos NSA / NSM para ${distLabel} en ${dt}`,
    intro:
      `Estos <strong>ritmos NSA / NSM</strong> están calculados para una ` +
      `marca de ${dt} en ${distLabel}. Intervalos cortos (3 min) a ${r3Dual}, ` +
      `medios (6 min) a ${r6Dual}, largos (10 min) a ${r10Dual}, y rodaje fácil ` +
      `alrededor de ${ezDual}. Usa la calculadora para ajustar a tu resultado real.`,
    howToName: `Calcular ritmos NSA para ${distLabel} en ${dt}`,
    distanceKey: distance,
    raceDistance,
    raceTime: time,
    displayTime: dt,
    equivalents,
    paceCard: {
      raceLabel: `${distTitle} ${dt}`,
      rep3min: r3,
      rep6min: r6,
      rep10min: r10,
      easy: ez,
      rep3minMi: r3Mi,
      rep6minMi: r6Mi,
      rep10minMi: r10Mi,
      easyMi: ezMi,
    },
  };
}

const RACE_PAGES: Record<Locale, RaceSeoPage[]> = {
  en: RACE_ENTRIES.map((e) => buildPage(e, 'en')),
  es: RACE_ENTRIES.map((e) => buildPage(e, 'es')),
  ko: RACE_ENTRIES.map((e) => buildPage(e, 'ko')),
  de: RACE_ENTRIES.map((e) => buildPage(e, 'de')),
  fr: RACE_ENTRIES.map((e) => buildPage(e, 'fr')),
  it: RACE_ENTRIES.map((e) => buildPage(e, 'it')),
  'pt-BR': RACE_ENTRIES.map((e) => buildPage(e, 'pt-BR')),
};

export function getRacePages(locale: Locale): RaceSeoPage[] {
  return RACE_PAGES[locale];
}

export function getRacePagesByDistance(
  locale: Locale,
): Record<RaceDistKey, RaceSeoPage[]> {
  const result: Record<RaceDistKey, RaceSeoPage[]> = {
    '5K': [],
    '10K': [],
    HM: [],
    marathon: [],
  };
  for (const page of RACE_PAGES[locale]) {
    result[page.distanceKey].push(page);
  }
  return result;
}

export function getRacePage(
  locale: Locale,
  slug: string,
): RaceSeoPage | undefined {
  return RACE_PAGES[locale].find((p) => p.slug === slug);
}

export function getNearbyRacePages(
  locale: Locale,
  page: RaceSeoPage,
  radius = 2,
): RaceSeoPage[] {
  const group = RACE_PAGES[locale].filter(
    (candidate) => candidate.distanceKey === page.distanceKey,
  );
  const index = group.findIndex((candidate) => candidate.slug === page.slug);
  if (index === -1) return [];

  const start = Math.max(0, index - radius);
  const end = Math.min(group.length, index + radius + 1);
  return group.slice(start, end);
}

export function getRaceAlternateSlug(
  locale: Locale,
  slug: string,
  alternateLocale: Locale,
): string | undefined {
  const idx = RACE_PAGES[locale].findIndex((p) => p.slug === slug);
  if (idx === -1) return undefined;
  return RACE_PAGES[alternateLocale][idx]?.slug;
}

export function createRaceSeoStructuredData(
  locale: Locale,
  page: RaceSeoPage,
): Record<string, unknown>[] {
  const site = 'https://norwegian-singles.app';
  const url = `${site}/${locale}/${page.slug}`;
  const t = useTranslations(locale);

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name:
            locale === 'it'
              ? 'Home'
              : locale === 'pt-BR'
                ? 'Início'
                : locale === 'es'
                  ? 'Inicio'
                  : locale === 'ko'
                    ? '홈'
                    : locale === 'de'
                      ? 'Start'
                      : locale === 'fr'
                        ? 'Accueil'
                        : 'Home',
          item: `${site}/${locale}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t('nav.guides'),
          item: `${site}/${locale}/guides/`,
        },
        {
          '@type': 'ListItem',
          position: 3,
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
          name:
            locale === 'it'
              ? 'Inserisci il tuo tempo di gara'
              : locale === 'pt-BR'
                ? 'Informe seu tempo de prova'
                : locale === 'es'
                  ? 'Introduce tu marca'
                  : locale === 'ko'
                    ? '레이스 기록 입력'
                    : locale === 'de'
                      ? 'Gib deine Rennzeit ein'
                      : locale === 'fr'
                        ? 'Saisis ton temps de course'
                        : 'Enter your race time',
          text:
            locale === 'it'
              ? 'Aggiungi un risultato recente per verificare questi ritmi.'
              : locale === 'pt-BR'
                ? 'Informe um resultado recente para conferir estes ritmos.'
                : locale === 'es'
                  ? 'Añade una marca reciente para confirmar los ritmos.'
                  : locale === 'ko'
                    ? '페이스를 확인할 최근 기록을 입력하세요.'
                    : locale === 'de'
                      ? 'Füge ein aktuelles Ergebnis hinzu, um diese Paces zu bestätigen.'
                      : locale === 'fr'
                        ? 'Ajoute un résultat récent pour confirmer ces allures.'
                        : 'Add a recent result to confirm these paces.',
        },
        {
          '@type': 'HowToStep',
          name:
            locale === 'it'
              ? 'Scegli le ore di allenamento settimanali'
              : locale === 'pt-BR'
                ? 'Escolha as horas de treino por semana'
                : locale === 'es'
                  ? 'Elige horas semanales'
                  : locale === 'ko'
                    ? '주간 훈련 시간 선택'
                    : locale === 'de'
                      ? 'Wähle die Wochenstunden'
                      : locale === 'fr'
                        ? 'Choisis tes heures hebdomadaires'
                        : 'Choose weekly training hours',
          text:
            locale === 'it'
              ? 'Scegli un volume settimanale che puoi sostenere con costanza.'
              : locale === 'pt-BR'
                ? 'Escolha um volume semanal que consiga repetir com consistência.'
                : locale === 'es'
                  ? 'Selecciona el volumen semanal que puedes repetir.'
                  : locale === 'ko'
                    ? '꾸준히 반복할 수 있는 주간 볼륨을 선택하세요.'
                    : locale === 'de'
                      ? 'Wähle den Wochenumfang, den du konstant wiederholen kannst.'
                      : locale === 'fr'
                        ? 'Choisis le volume hebdomadaire que tu peux répéter régulièrement.'
                        : 'Select the weekly volume you can repeat consistently.',
        },
        {
          '@type': 'HowToStep',
          name:
            locale === 'it'
              ? 'Genera i ritmi e il piano'
              : locale === 'pt-BR'
                ? 'Gere os ritmos e o plano'
                : locale === 'es'
                  ? 'Genera ritmos y plan'
                  : locale === 'ko'
                    ? '페이스와 플랜 생성'
                    : locale === 'de'
                      ? 'Paces und Plan generieren'
                      : locale === 'fr'
                        ? 'Génère les allures et le plan'
                        : 'Generate paces and plan',
          text:
            locale === 'it'
              ? 'Ottieni i ritmi sotto soglia, il ritmo lento e una settimana NSA / NSM.'
              : locale === 'pt-BR'
                ? 'Obtenha os ritmos sub-limiar, o ritmo leve e uma semana NSA / NSM.'
                : locale === 'es'
                  ? 'Obtén ritmos sub-umbral, ritmo fácil y una semana NSA/NSM.'
                  : locale === 'ko'
                    ? '서브스레숄드 페이스, 이지 페이스, NSA/NSM 주간을 확인하세요.'
                    : locale === 'de'
                      ? 'Erhalte Sub-Threshold-Paces, lockeres Tempo und eine NSA/NSM-Woche.'
                      : locale === 'fr'
                        ? "Obtiens des allures sous-seuil, l'allure facile et une semaine NSA/NSM."
                        : 'Get sub-threshold paces, easy pace, and an NSA/NSM week.',
        },
      ],
    },
  ];
}
