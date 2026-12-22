import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import TrainingForm from '../TrainingForm';

it.each([true, false])(
  'shares prefilled, validated controls in compact=%s mode',
  (compact) => {
    const html = renderToStaticMarkup(
      createElement(TrainingForm, {
        locale: 'es',
        compact,
        initialValues: {
          raceDistance: '10K',
          raceTime: '1:05:00',
          weeklyHours: 13,
          unit: 'mile',
        },
        onCancel: compact ? vi.fn() : undefined,
        onSubmitPlan: compact ? vi.fn() : undefined,
      }),
    );
    expect(html).toMatch(/<option value="10K" selected/);
    expect(html).toContain('value="1:05:00"');
    expect(html).toMatch(/<input[^>]*aria-invalid="true"[^>]*value="13"/);
    expect(html).toContain('role="alert"');
    expect(html.includes('Cancelar')).toBe(compact);
    expect(html.includes('Actualizar plan')).toBe(compact);
  },
);

it.each([true, false])(
  'hydrates threshold mode with prefilled LT2 pace in compact=%s mode',
  (compact) => {
    const html = renderToStaticMarkup(
      createElement(TrainingForm, {
        locale: 'en',
        compact,
        initialValues: {
          inputMode: 'threshold',
          thresholdPace: '4:15',
          thresholdPaceUnit: 'km',
          weeklyHours: 6,
          unit: 'km',
        },
        onCancel: compact ? vi.fn() : undefined,
        onSubmitPlan: compact ? vi.fn() : undefined,
      }),
    );
    expect(html).toContain('Threshold pace');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('value="4:15"');
    expect(html).toContain('Calculate from 30-min time trial');
    expect(html).not.toContain('<select');
  },
);
