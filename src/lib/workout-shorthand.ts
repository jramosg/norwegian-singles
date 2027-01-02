import { referencePaces, references, resolveTarget } from './pace-percent';
import { validWorkout, type Segment, type Block } from './custom-workouts';
import { KM_PER_MILE } from './paces';
import type { TrainingPaces, Unit } from '../types';

// A bare pair shares a unit. Explicit suffixes take priority on each step.
export function parseBlocks(
  input: string,
  paces: TrainingPaces,
  unit: Unit,
  values = referencePaces(paces),
): Block[] | null {
  const blocks: Block[] = [];
  for (const raw of input.toLowerCase().replace(/[ \t]/g, '').split(/[+\n]/)) {
    const match = /^(?:(\d+)[x×])?(\d+)[x×](.+)$/.exec(raw);
    if (!match) return null;
    const [, sets, reps, body] = match;
    const [sequence, gap, ...extra] = body.split(';');
    if (extra.length || (gap !== undefined && !sets)) return null;
    const inferred = parseFloat(sequence) >= 100 ? 'm' : 's';
    function parse(text: string, recovery: boolean): Segment | null {
      const parts = text.split('>');
      if (parts.length > 2) return null;
      const [base, last] = parts;
      const relativeMatch = /@(\d+(?:[.,]\d+)?)%([a-z0-9]+)$/.exec(base);
      const reference =
        references.find((r) => r.toLowerCase() === relativeMatch?.[2]) ??
        (relativeMatch?.[2] === 'threshold' ? 'LT' : undefined);
      if (relativeMatch && (!reference || last !== undefined)) return null;
      const relative =
        relativeMatch && reference
          ? { reference, percent: Number(relativeMatch[1].replace(',', '.')) }
          : undefined;
      const zone = /@z([1-5])$/.exec(base);
      if (zone && last !== undefined) return null;
      const factor = unit === 'mile' ? KM_PER_MILE : 1;
      const step =
        /^(\d+(?:[.,]\d+)?)(s|min|m|km|mi)?(?:@(\d{1,2}):([0-5]\d))?$/.exec(
          relativeMatch
            ? base.slice(0, relativeMatch.index)
            : zone
              ? base.slice(0, -3)
              : base,
        );
      if (!step) return null;
      const [, amount, measure = inferred, minutes, seconds] = step;
      const pace = minutes
        ? (Number(minutes) * 60 + Number(seconds)) /
          (unit === 'mile' ? KM_PER_MILE : 1)
        : recovery
          ? paces.easy
          : paces.fiveKSeconds / 5;
      const end =
        last === undefined ? null : /^(\d{1,2}):([0-5]\d)$/.exec(last);
      if (last !== undefined && (!end || !minutes || Number(reps) < 2))
        return null;
      return {
        ...(zone ? { hrZone: Number(zone[1]) } : {}),
        ...(end
          ? { endPace: (Number(end[1]) * 60 + Number(end[2])) / factor }
          : {}),
        amount:
          Number(amount.replace(',', '.')) * (measure === 'km' ? 1000 : 1),
        measure: measure === 'km' ? 'm' : (measure as Segment['measure']),
        kind: recovery ? 'recovery' : 'work',
        ...(relative ? { relative } : {}),
        pace: relative ? resolveTarget(relative, values) : pace,
      };
    }
    const steps: Segment[] = [];
    for (const part of sequence.split(/[-/]/)) {
      const step = parse(part, steps.length % 2 === 1);
      if (!step) return null;
      steps.push(step);
    }
    const pause = parse(gap ?? '0s', true);
    if (!pause) return null;
    blocks.push({
      sets: Number(sets ?? 1),
      reps: Number(reps),
      steps,
      gap: pause,
    });
  }
  return validWorkout({ name: 'Preview', warmup: 0, cooldown: 0, blocks })
    ? blocks
    : null;
}
