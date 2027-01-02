import type { PaceRange, TrainingPaceRanges } from '../types';

type PlanRanges = Omit<TrainingPaceRanges, 'marathonPace'>;

// Positive root of the Daniels running oxygen cost equation. Velocity is in m/min.
function paceAtOxygenCost(vo2: number): number {
  const b = 0.182258;
  const a = 0.000104;
  const c = vo2 + 4.6;
  const velocity = (2 * c) / (b + Math.sqrt(b * b + 4 * a * c));
  return 60_000 / velocity;
}

/** Bands inferred from the public calculator. All values are seconds per km. */
export function getBakkenBands(
  vdot: number,
  threshold = paceAtOxygenCost(vdot * 0.88),
) {
  const band = (fast: number, slow: number): PaceRange => ({
    minSecPerKm: threshold * fast,
    maxSecPerKm: threshold * slow,
  });
  return {
    veryShort: band(0.99, 1.01),
    short: band(1.01, 1.03),
    medium: band(1.03, 1.06),
    long: band(1.06, 1.09),
    easy: {
      minSecPerKm: paceAtOxygenCost(vdot * 0.65),
      maxSecPerKm: paceAtOxygenCost(vdot * 0.59),
    },
  };
}

export function bakkenBandForDuration(seconds: number) {
  // Split gaps at their midpoint, with ties going to the longer band.
  // At the shared 60-second boundary, choose the longer band too.
  if (seconds < 60) return 'veryShort';
  if (seconds < 210) return 'short'; // between 3 and 4 minutes
  if (seconds < 390) return 'medium'; // between 5 and 8 minutes
  return 'long';
}

export function getBakkenPlanRanges(
  vdot: number,
  threshold?: number,
): PlanRanges {
  const bands = getBakkenBands(vdot, threshold);
  return {
    rep3min: bands[bakkenBandForDuration(180)],
    rep6min: bands[bakkenBandForDuration(360)],
    rep10min: bands[bakkenBandForDuration(600)],
    easy: bands.easy,
  };
}

export function midpointPace(range: PaceRange): number {
  return (range.minSecPerKm + range.maxSecPerKm) / 2;
}
