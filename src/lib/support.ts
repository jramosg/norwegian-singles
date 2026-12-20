import type { Locale } from '../types';

export const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/jramosg';
export const GRATITUDE_DISMISSED_KEY = 'nsm-gratitude-dismissed';

export type GratitudeTrigger = 'share' | 'image' | 'tab';

export interface GratitudeCopy {
  share: string;
  image: string;
  tab: string;
  dismiss: string;
}

export const GRATITUDE_COPY: Record<Locale, GratitudeCopy> = {
  en: {
    share: 'Plan link shared. Help fund watch sync and calendar export.',
    image: 'Plan card saved. Help fund watch sync and calendar export.',
    tab: 'Finding this plan useful? Help keep Norwegian Singles free.',
    dismiss: 'Dismiss support message',
  },
  es: {
    share:
      'Enlace del plan compartido. Ayuda a financiar la sincronización con reloj y calendario.',
    image:
      'Tarjeta del plan guardada. Ayuda a financiar la sincronización con reloj y calendario.',
    tab: '¿Te resulta útil este plan? Ayuda a mantener Norwegian Singles gratis.',
    dismiss: 'Cerrar mensaje de apoyo',
  },
  it: {
    share:
      'Link del piano condiviso. Aiuta a finanziare sincronizzazione orologio e calendario.',
    image:
      'Scheda del piano salvata. Aiuta a finanziare sincronizzazione orologio e calendario.',
    tab: 'Ti è utile questo piano? Aiuta a mantenere Norwegian Singles gratuito.',
    dismiss: 'Chiudi messaggio di supporto',
  },
  'pt-BR': {
    share:
      'Link do plano compartilhado. Ajude a financiar a sincronização com relógio e calendário.',
    image:
      'Cartão do plano salvo. Ajude a financiar a sincronização com relógio e calendário.',
    tab: 'Este plano está ajudando? Ajude a manter o Norwegian Singles gratuito.',
    dismiss: 'Fechar mensagem de apoio',
  },
  ko: {
    share:
      '플랜 링크를 공유했습니다. 워치 동기화와 캘린더 내보내기 개발을 응원해 주세요.',
    image:
      '플랜 카드를 저장했습니다. 워치 동기화와 캘린더 내보내기 개발을 응원해 주세요.',
    tab: '이 플랜이 도움이 되셨나요? Norwegian Singles를 무료로 유지할 수 있게 응원해 주세요.',
    dismiss: '후원 안내 닫기',
  },
  de: {
    share:
      'Planlink geteilt. Hilf mit, Uhrensynchronisierung und Kalenderexport zu finanzieren.',
    image:
      'Plankarte gespeichert. Hilf mit, Uhrensynchronisierung und Kalenderexport zu finanzieren.',
    tab: 'Hilft dir dieser Plan? Unterstütze Norwegian Singles, damit es kostenlos bleibt.',
    dismiss: 'Unterstützungshinweis schließen',
  },
  fr: {
    share:
      'Lien du plan partagé. Aidez à financer la synchro montre et l’export calendrier.',
    image:
      'Carte du plan enregistrée. Aidez à financer la synchro montre et l’export calendrier.',
    tab: 'Ce plan vous est utile ? Aidez à garder Norwegian Singles gratuit.',
    dismiss: 'Fermer le message de soutien',
  },
};

export function buildBuyMeACoffeeUrl(
  placement: string,
  locale: Locale,
): string {
  const params = new URLSearchParams({
    utm_source: 'norwegian-singles',
    utm_medium: 'web',
    utm_campaign: placement,
    utm_content: locale,
  });
  return `${BUY_ME_A_COFFEE_URL}?${params.toString()}`;
}

export function isGratitudeDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(GRATITUDE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissGratitude(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(GRATITUDE_DISMISSED_KEY, '1');
  } catch {
    // Ignore blocked storage; in-memory state still hides the bar.
  }
}
