import React from 'react';
import type {
  WorkoutControlsCopy,
  WorkoutControlsUiKey,
} from '../../i18n/island-copy-client';
import type { Locale, Unit, WorkoutSettings, EasyStep } from '../../types';
import {
  metersPerUnit,
  validStep,
  stepLabel,
} from '../../lib/workout-settings';
import './WorkoutControls.css';

export default function WorkoutControls({
  locale,
  copy,
  unit,
  settings,
  onChange,
}: {
  locale: Locale;
  copy: WorkoutControlsCopy;
  unit: Unit;
  settings?: WorkoutSettings;
  onChange: (settings?: WorkoutSettings) => void;
}) {
  const summaryRef = React.useRef<HTMLElement>(null);
  const t = (key: WorkoutControlsUiKey) => copy[key];
  const scale = metersPerUnit(unit);
  const steps = ['warmup', 'cooldown'] as const;
  const labels = {
    warmup: t('plan.stepWarmup'),
    cooldown: t('plan.stepCooldown'),
  };
  const fallback = t('plan.stepDefault');
  function summary(step?: EasyStep) {
    if (!step) return fallback;
    return 'meters' in step
      ? stepLabel(0, step.meters, unit, locale)
      : step.minutes + ' min';
  }
  return (
    <details className="workout-controls">
      <summary ref={summaryRef}>
        <span>
          {labels.warmup} · {labels.cooldown}
        </span>
        <span>
          {settings
            ? steps.map((key) => summary(settings[key])).join(' / ')
            : fallback}
        </span>
      </summary>
      <p>{t('plan.stepScope')}</p>
      <div className="workout-fields">
        {steps.map((key) => {
          const step = settings?.[key];
          const mode = !step
            ? 'default'
            : 'meters' in step
              ? 'distance'
              : 'time';
          const distance = mode === 'distance';
          const suffix = distance ? (unit === 'mile' ? 'mi' : 'km') : 'min';
          const value =
            step &&
            ('minutes' in step
              ? step.minutes
              : Number((step.meters / scale).toFixed(2)));
          function update(next?: EasyStep) {
            const result = { ...settings, [key]: next };
            onChange(result.warmup || result.cooldown ? result : undefined);
          }
          return (
            <fieldset key={key}>
              <legend>{labels[key]}</legend>
              <div>
                <select
                  aria-label={labels[key]}
                  value={mode}
                  onChange={(event) => {
                    const choice = event.target.value;
                    update(
                      choice === 'default'
                        ? undefined
                        : choice === 'time'
                          ? { minutes: 10 }
                          : { meters: scale },
                    );
                  }}
                >
                  <option value="default">{fallback}</option>
                  <option value="time">{t('schedule.subTTime')}</option>
                  <option value="distance">{t('schedule.subTDistance')}</option>
                </select>
                {step && (
                  <label>
                    <input
                      key={mode + unit}
                      aria-label={labels[key] + ' (' + suffix + ')'}
                      type="number"
                      inputMode={distance ? 'decimal' : 'numeric'}
                      required
                      min={distance ? 0.01 : 1}
                      max={
                        distance ? Math.floor((50000 / scale) * 100) / 100 : 180
                      }
                      step={distance ? 0.01 : 1}
                      defaultValue={value}
                      onChange={(event) => {
                        const field = event.currentTarget;
                        const next = distance
                          ? {
                              meters: Number(
                                (field.valueAsNumber * scale).toFixed(3),
                              ),
                            }
                          : { minutes: field.valueAsNumber };
                        if (field.validity.valid && validStep(next))
                          update(next);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter')
                          event.currentTarget.reportValidity();
                      }}
                      onBlur={(event) => {
                        if (!event.currentTarget.validity.valid)
                          event.currentTarget.value = String(value);
                      }}
                    />
                    {suffix}
                  </label>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>
      {settings && (
        <button
          type="button"
          className="pv-share-btn"
          onClick={() => {
            onChange();
            summaryRef.current?.focus();
          }}
        >
          {t('schedule.reset')}
        </button>
      )}
    </details>
  );
}
