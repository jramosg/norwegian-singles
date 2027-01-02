import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import LivePreview from '../LivePreview';
import TrainingForm from '../TrainingForm';
import { locales, useTranslations } from '../../../i18n/ui';
import type { Locale } from '../../../types';

const EXPECTED_CTA_LABELS: Record<Locale, string> = {
  en: 'Open full 7-day plan &amp; exports',
  es: 'Abrir plan de 7 días y descargas',
  fr: 'Ouvrir le plan 7 jours et exports',
  de: 'Kompletten 7-Tage-Plan &amp; Exporte öffnen',
  it: 'Apri il piano 7 giorni ed esportazioni',
  'pt-BR': 'Abrir plano de 7 dias e exportações',
  ko: '전체 7일 플랜 및 내보내기 열기',
};

const EXPECTED_SUPPORT_PROMPTS: Record<Locale, string> = {
  en: 'Helpful paces? Keep this calculator free',
  it: 'Ritmi utili? Aiuta a tenere gratuito questo strumento',
  'pt-BR': 'Ritmos úteis? Ajude a manter esta calculadora gratuita',
  es: '¿Te sirven los ritmos? Mantén gratis esta calculadora',
  ko: '페이스가 도움이 됐나요? 무료 계산기 유지 응원하기',
  de: 'Hilfreiche Paces? Halte diesen Rechner kostenlos',
  fr: 'Allures utiles ? Aidez à garder cet outil gratuit',
};

const EXPECTED_DISPLAY_UNIT_LABELS: Record<Locale, string> = {
  en: 'Workout display unit',
  es: 'Unidad de visualización del entrenamiento',
  fr: 'Unité d&#x27;affichage de l&#x27;entraînement',
  de: 'Anzeigeeinheit für Training',
  it: 'Unità di visualizzazione allenamento',
  'pt-BR': 'Unidade de exibição do treino',
  ko: '운동 표시 단위',
};

describe('LivePreview footer CTA and support cue', () => {
  it.each(locales)(
    'renders localized full-plan CTA and Buy Me a Coffee support cue in %s',
    (locale) => {
      const t = useTranslations(locale);
      const html = renderToStaticMarkup(
        createElement(LivePreview, {
          locale,
          input: {
            raceDistance: '5K',
            raceTime: '19:30',
            weeklyHours: 6,
            unit: 'km',
          },
          distanceLabel: '5K',
          validHours: true,
          seoPage: `/${locale}/`,
          onUnitChange: vi.fn(),
        }),
      );

      expect(html).toContain('class="tf-output-cta-btn"');
      expect(html).toContain('class="tf-output-cta-icon"');
      expect(html).not.toContain('→');
      expect(html).toContain(EXPECTED_CTA_LABELS[locale]);
      expect(html).toContain('class="tf-output-cta-caption"');
      expect(html).toContain('data-monetization-block="live-preview-support"');
      expect(html).toContain('data-placement="live-preview"');
      expect(html).toContain('href="https://buymeacoffee.com/jramosg"');
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain('data-monetization="support"');
      expect(html).toContain('data-item="buy-me-a-coffee"');
      expect(html).toContain(EXPECTED_SUPPORT_PROMPTS[locale]);
      expect(html).toContain(t('support.floatingButton'));
    },
  );

  it('renders a localized workout display unit control outside both tab panels', () => {
    for (const locale of locales) {
      const html = renderToStaticMarkup(
        createElement(LivePreview, {
          locale,
          input: {
            raceDistance: '5K',
            raceTime: '19:30',
            weeklyHours: 6,
            unit: 'mile',
          },
          distanceLabel: '5K',
          validHours: true,
          seoPage: `/${locale}/`,
          onUnitChange: vi.fn(),
        }),
      );

      expect(html).toContain(EXPECTED_DISPLAY_UNIT_LABELS[locale]);
      expect(html).toContain('class="unit-toggle tf-output-unit-toggle"');
      expect(html).toContain(
        'aria-pressed="false" class="unit-toggle-btn ">km</button>',
      );
      expect(html).toContain(
        'aria-pressed="true" class="unit-toggle-btn is-active">mi</button>',
      );
      expect(html.indexOf('class="tf-output-display-unit"')).toBeLessThan(
        html.indexOf('role="tabpanel"'),
      );
      expect(html).not.toContain('class="tf-output-display-unit"></div>');
    }
  });

  it('renders LivePreview footer inside non-compact TrainingForm and omits it in compact mode', () => {
    const fullHtml = renderToStaticMarkup(
      createElement(TrainingForm, {
        locale: 'en',
        compact: false,
        initialValues: {
          raceDistance: '5K',
          raceTime: '20:00',
          weeklyHours: 6,
          unit: 'km',
        },
      }),
    );

    expect(fullHtml).toContain('class="tf-output-cta-btn"');
    expect(fullHtml).toContain(
      'data-monetization-block="live-preview-support"',
    );

    const compactHtml = renderToStaticMarkup(
      createElement(TrainingForm, {
        locale: 'en',
        compact: true,
        initialValues: {
          raceDistance: '5K',
          raceTime: '20:00',
          weeklyHours: 6,
          unit: 'km',
        },
      }),
    );

    expect(compactHtml).not.toContain('class="tf-output-cta-btn"');
    expect(compactHtml).not.toContain(
      'data-monetization-block="live-preview-support"',
    );
  });
});
