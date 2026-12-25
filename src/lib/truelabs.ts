import type { Locale } from '../types';
import {
  MONETIZATION_IMPRESSION_THRESHOLDS,
  isMonetizationEntryVisible,
  sendBeaconWithFallback,
} from './analytics';

export const TRUELABS_DISMISS_KEY = 'nsm-truelabs-dismissed';
export const TRUELABS_DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type TrueLabsItem = 'truehrv' | 'truealpha1';

export type TrueLabsCompanionCopy = {
  recsLabel: string;
  footerLabel: string;
  recovery: string;
  easy: string;
  langNote?: string;
};

export const trueLabsCompanionCopy: Record<Locale, TrueLabsCompanionCopy> = {
  en: {
    recsLabel: 'Free Garmin apps from TrueLabs',
    footerLabel: 'Garmin apps:',
    recovery: 'Track recovery between sessions',
    easy: 'Keep easy runs easy',
  },
  es: {
    recsLabel: 'Apps gratuitas para Garmin de TrueLabs',
    footerLabel: 'Apps para Garmin:',
    recovery: 'Sigue tu recuperación entre sesiones',
    easy: 'Controla la intensidad de los rodajes suaves',
  },
  it: {
    recsLabel: 'App gratuite per Garmin di TrueLabs',
    footerLabel: 'App Garmin:',
    recovery: 'Segui il recupero tra le sessioni',
    easy: 'Controlla l’intensità delle corse facili',
    langNote: 'In inglese',
  },
  'pt-BR': {
    recsLabel: 'Apps gratuitos para Garmin da TrueLabs',
    footerLabel: 'Apps Garmin:',
    recovery: 'Acompanhe a recuperação entre treinos',
    easy: 'Controle o esforço nos treinos leves',
    langNote: 'Em inglês',
  },
  fr: {
    recsLabel: 'Applis Garmin gratuites de TrueLabs',
    footerLabel: 'Applis Garmin :',
    recovery: 'Suivez votre récupération entre les séances',
    easy: 'Gérez l’effort en footing',
    langNote: 'En anglais',
  },
  de: {
    recsLabel: 'Kostenlose Garmin-Apps von TrueLabs',
    footerLabel: 'Garmin-Apps:',
    recovery: 'Erholung zwischen Einheiten verfolgen',
    easy: 'Lockere Läufe locker halten',
    langNote: 'Auf Englisch',
  },
  ko: {
    recsLabel: 'TrueLabs의 무료 Garmin 앱',
    footerLabel: 'Garmin 앱:',
    recovery: '훈련 사이 회복 상태 확인',
    easy: '가벼운 달리기 강도 조절',
    langNote: '영어',
  },
};

export function getTrueLabsLang(locale: Locale): 'en' | 'es' {
  return locale === 'es' ? 'es' : 'en';
}

export function buildTrueLabsUrl({
  item,
  locale,
  placement,
}: {
  item: TrueLabsItem;
  locale: Locale;
  placement: string;
}): string {
  const lang = getTrueLabsLang(locale);
  const basePath = item === 'truealpha1' ? `/alpha1/${lang}/` : `/${lang}/`;
  const ref = `${placement}.${item}.${locale}`;
  const params = new URLSearchParams({
    utm_source: 'norwegian-singles',
    utm_medium: 'referral',
    utm_campaign: 'truelabs',
    utm_content: ref,
  });
  return `https://truelabs.jonramos.dev${basePath}?${params.toString()}#nsm=${ref}`;
}

export function shouldShowTrueLabs(now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(TRUELABS_DISMISS_KEY);
    if (!raw) return true;

    const expiresAt = Number(raw);
    if (Number.isFinite(expiresAt) && expiresAt > now) {
      return false;
    }

    // Treat legacy '1' flags and expired timestamps as expired.
    if (typeof localStorage.removeItem === 'function') {
      localStorage.removeItem(TRUELABS_DISMISS_KEY);
    }
    return true;
  } catch {
    // Fail open when storage is blocked so first-time visitors still see TrueLabs.
    return true;
  }
}

export function dismissTrueLabs(now: number = Date.now()): boolean {
  try {
    localStorage.setItem(
      TRUELABS_DISMISS_KEY,
      String(now + TRUELABS_DISMISS_TTL_MS),
    );
    return true;
  } catch {
    // The card is still dismissed in memory for the active page.
    return false;
  }
}

// One impression per link per page, including cards restored from the back cache.
export function observeLinks(card: HTMLElement, locale: string) {
  if (typeof IntersectionObserver === 'undefined') return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const link = entry.target as HTMLAnchorElement;
        if (
          document.hidden ||
          card.hidden ||
          Boolean(card.closest?.('[hidden]')) ||
          Boolean(link.dataset.seen) ||
          !isMonetizationEntryVisible(entry)
        )
          continue;
        link.dataset.seen = '1';
        observer.unobserve(link);
        const placement = link.dataset.placement || 'unknown';
        const item = link.dataset.item || 'unknown';
        const rawPath =
          (typeof window !== 'undefined'
            ? window.location?.pathname
            : undefined) || '/';
        const path = rawPath.split(/[?#]/, 1)[0] || '/';
        const params = new URLSearchParams({
          event: 'monetization_impression',
          locale,
          path,
          detail: `block=truelabs,placement=${placement},item=${item}`,
        });
        sendBeaconWithFallback(`/events/funnel?${params.toString()}`);
      }
    },
    { threshold: MONETIZATION_IMPRESSION_THRESHOLDS },
  );
  function refresh() {
    observer.disconnect();
    if (!document.hidden) {
      card
        .querySelectorAll('a[data-item]:not([data-seen])')
        .forEach((link) => observer.observe(link));
    }
  }
  refresh();
  document.addEventListener('visibilitychange', refresh);
  return () => {
    document.removeEventListener('visibilitychange', refresh);
    observer.disconnect();
  };
}
