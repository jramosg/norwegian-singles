import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { computeLivePreview } from '../../../lib/live-preview';
import TrainingForm, {
  convertThresholdInputsOnUnitChange,
} from '../TrainingForm';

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
    expect(html).not.toContain('Race distance');
    expect(html).toContain('Training pace model');
  },
);

it('renders Hours/km volume toggle, distance mode input, and live estimated distance hint', () => {
  const html = renderToStaticMarkup(
    createElement(TrainingForm, {
      locale: 'en',
      compact: false,
      initialValues: {
        raceDistance: '5K',
        raceTime: '20:00',
        weeklyHours: 6,
        volumeMode: 'distance',
        weeklyDistance: 67,
        unit: 'km',
      },
    }),
  );

  expect(html).toContain('Weekly volume');
  expect(html).toContain('tf-volume-toggle');
  expect(html).toContain('value="67"');
  expect(html).toContain('km/week');
  expect(html).toContain('6 h/week (~67.7 km)');
  expect(html).toContain('3.5–12 h/week tiers');
  expect(html).toContain('~67.7 km');
});

it('accepts expanded 3.5, 10, and 12 h/week tiers without validation errors', () => {
  const cases = [
    { weeklyHours: 3.5, doubleThreshold: false, expected: '3.5 h/week' },
    { weeklyHours: 10, doubleThreshold: false, expected: '10h 00m' },
    { weeklyHours: 12, doubleThreshold: true, expected: '12h 00m' },
  ] as const;
  for (const { weeklyHours, doubleThreshold, expected } of cases) {
    const html = renderToStaticMarkup(
      createElement(TrainingForm, {
        locale: 'en',
        compact: false,
        initialValues: {
          raceDistance: '5K',
          raceTime: '20:00',
          weeklyHours,
          doubleThreshold,
          unit: 'km',
        },
      }),
    );
    expect(html).not.toContain('role="alert"');
    expect(html).toContain(expected);
  }
});

it('places the workout display unit control in the preview card and keeps input and output units independent', () => {
  const html = renderToStaticMarkup(
    createElement(TrainingForm, {
      locale: 'en',
      initialValues: {
        inputMode: 'threshold',
        thresholdPace: '4:15',
        thresholdPaceUnit: 'km',
        weeklyHours: 6,
        unit: 'mile',
      },
    }),
  );

  expect(html).toContain('Pace unit');
  expect(html).toContain('Workout display unit');
  expect(html.indexOf('Workout display unit')).toBeGreaterThan(
    html.indexOf('</form>'),
  );
  expect(html).not.toMatch(/>Unit</);
  expect(html).toContain('<span class="tf-hours-unit">/km</span>');
  expect(html).toContain('/mi</em>');
});

it('omits the workout display unit control from compact edit forms', () => {
  const html = renderToStaticMarkup(
    createElement(TrainingForm, {
      locale: 'en',
      compact: true,
      initialValues: {
        raceDistance: '5K',
        raceTime: '20:00',
        weeklyHours: 6,
        unit: 'km',
      },
      onSubmitPlan: vi.fn(),
    }),
  );

  expect(html).not.toContain('tf-output-display-unit');
  expect(html).not.toContain('Workout display unit');
});

describe('convertThresholdInputsOnUnitChange', () => {
  it('converts threshold pace in place and keeps LivePreview paces consistent', () => {
    const before = computeLivePreview({
      inputMode: 'threshold',
      thresholdPace: '4:15',
      thresholdPaceUnit: 'km',
      weeklyHours: 6,
      unit: 'km',
    });

    const converted = convertThresholdInputsOnUnitChange({
      thresholdPace: '4:15',
      timeTrialDistanceRaw: '',
      fromUnit: 'km',
      toUnit: 'mile',
    });

    expect(converted).toEqual({
      thresholdPace: '6:50',
      timeTrialDistanceRaw: '',
      convertedFrom: { pace: '4:15', unit: 'km' },
    });

    const after = computeLivePreview({
      inputMode: 'threshold',
      thresholdPace: converted.thresholdPace,
      thresholdPaceUnit: 'mile',
      weeklyHours: 6,
      unit: 'km',
    });

    expect(after.weekSessions[0].paceWithUnit).toBe(
      before.weekSessions[0].paceWithUnit,
    );
    expect(after.weekSessions[0].paceWithUnit).toBe('4:25–4:31/km');
  });

  it('converts 30-min time trial distance and keeps threshold pace synchronized', () => {
    const miToKm = convertThresholdInputsOnUnitChange({
      thresholdPace: '6:40',
      timeTrialDistanceRaw: '4.5',
      fromUnit: 'mile',
      toUnit: 'km',
    });

    expect(miToKm).toEqual({
      thresholdPace: '4:09',
      timeTrialDistanceRaw: '7.24',
      convertedFrom: { pace: '6:40', unit: 'mile' },
    });

    const kmToMi = convertThresholdInputsOnUnitChange({
      thresholdPace: '4:15',
      timeTrialDistanceRaw: '7.06',
      fromUnit: 'km',
      toUnit: 'mile',
    });

    expect(kmToMi).toEqual({
      thresholdPace: '6:50',
      timeTrialDistanceRaw: '4.39',
      convertedFrom: { pace: '4:15', unit: 'km' },
    });
  });

  it('leaves empty or partial pace inputs unchanged without a conversion note', () => {
    expect(
      convertThresholdInputsOnUnitChange({
        thresholdPace: '',
        timeTrialDistanceRaw: '',
        fromUnit: 'km',
        toUnit: 'mile',
      }),
    ).toEqual({
      thresholdPace: '',
      timeTrialDistanceRaw: '',
      convertedFrom: null,
    });

    expect(
      convertThresholdInputsOnUnitChange({
        thresholdPace: '4:',
        timeTrialDistanceRaw: '',
        fromUnit: 'km',
        toUnit: 'mile',
      }),
    ).toEqual({
      thresholdPace: '4:',
      timeTrialDistanceRaw: '',
      convertedFrom: null,
    });
  });
});

it.each([true, false])(
  'keeps nine-hour singles and offers doubles in compact=%s mode',
  (compact) => {
    const render = (weeklyHours: number, doubleThreshold = false) =>
      renderToStaticMarkup(
        createElement(TrainingForm, {
          locale: 'en',
          compact,
          initialValues: {
            raceDistance: '5K',
            raceTime: '20:00',
            weeklyHours,
            doubleThreshold,
            unit: 'km',
          },
        }),
      );
    expect(render(8)).not.toContain('Double threshold');
    expect(render(9)).toContain('Double threshold');
    expect(render(9)).not.toContain('Long reps');
    expect(render(9, true)).toContain('Long reps');
    expect(render(10)).toContain('Single threshold');
    expect(render(9.25)).toContain('value="15"');
    expect(render(10, true)).toContain('Long reps');
    expect(render(10)).not.toContain('role="alert"');
    expect(render(11)).toContain('Choose double threshold');
    expect(render(14, true)).toContain('For experienced runners');
    expect(render(14, true)).not.toContain('role="alert"');
    expect(render(14.25, true)).toContain('role="alert"');
  },
);
