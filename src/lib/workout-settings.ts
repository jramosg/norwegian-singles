import type { EasyStep, WorkoutSettings, Unit } from '../types';

export function validStep(step: unknown): step is EasyStep {
  if (!step || typeof step !== 'object') return false;
  if ('minutes' in step)
    return (
      !('meters' in step) &&
      Number.isInteger(step.minutes) &&
      Number(step.minutes) >= 1 &&
      Number(step.minutes) <= 180
    );
  return (
    'meters' in step &&
    typeof step.meters === 'number' &&
    step.meters >= 10 &&
    step.meters <= 50000
  );
}

export function metersPerUnit(unit: Unit) {
  return unit === 'mile' ? 1609.344 : 1000;
}

export function stepLabel(
  seconds: number,
  meters: number | undefined,
  unit: Unit,
  locale: string,
) {
  if (meters === undefined) return seconds / 60 + ' min';
  return (
    new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
      meters / metersPerUnit(unit),
    ) +
    ' ' +
    (unit === 'mile' ? 'mi' : 'km')
  );
}

export function splitWarmupCooldownSec(
  totalDurationMin: number,
  workSec: number,
  totalRecoverySec: number,
  explicitWuCdMin?: number,
): { warmupSec: number; cooldownSec: number } {
  if (explicitWuCdMin !== undefined && explicitWuCdMin > 0) {
    const wuMin = Math.ceil(explicitWuCdMin / 2);
    const cdMin = Math.max(5, explicitWuCdMin - wuMin);
    return { warmupSec: wuMin * 60, cooldownSec: cdMin * 60 };
  }
  const remainingMin = Math.max(
    10,
    Math.round((totalDurationMin * 60 - workSec - totalRecoverySec) / 60),
  );
  const wuMin =
    remainingMin >= 16 && remainingMin <= 22 ? 10 : Math.ceil(remainingMin / 2);
  const cdMin = Math.max(5, remainingMin - wuMin);
  return { warmupSec: wuMin * 60, cooldownSec: cdMin * 60 };
}

export function workoutTiming(
  originalMinutes: number,
  workSec: number,
  recoverySec: number,
  easyPace: number,
  settings?: WorkoutSettings,
  explicitMinutes?: number,
  fixedEasySteps?: { warmupSec: number; cooldownSec: number },
) {
  const defaults =
    fixedEasySteps ??
    splitWarmupCooldownSec(
      originalMinutes,
      workSec,
      recoverySec,
      explicitMinutes,
    );
  const resolve = (step: EasyStep | undefined, fallback: number) => {
    if (!step) return fallback;
    return 'minutes' in step
      ? step.minutes * 60
      : (step.meters * easyPace) / 1000;
  };
  const warmupSec = resolve(settings?.warmup, defaults.warmupSec);
  const cooldownSec = resolve(settings?.cooldown, defaults.cooldownSec);
  const totalDurationMin =
    settings?.warmup || settings?.cooldown
      ? fixedEasySteps
        ? (workSec + recoverySec + warmupSec + cooldownSec) / 60
        : Math.round((workSec + recoverySec + warmupSec + cooldownSec) / 60)
      : originalMinutes;
  return {
    warmupSec,
    cooldownSec,
    totalDurationMin,
    ...(settings?.warmup && 'meters' in settings.warmup
      ? { warmupDistanceM: settings.warmup.meters }
      : {}),
    ...(settings?.cooldown && 'meters' in settings.cooldown
      ? { cooldownDistanceM: settings.cooldown.meters }
      : {}),
  };
}
