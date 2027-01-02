import { useRef, useState } from 'react';
import type { WorkoutTextCopy } from '../../i18n/island-copy-client';
import type { Unit } from '../../types';
import { KM_PER_MILE } from '../../lib/paces';
import {
  references,
  resolveTarget,
  reversePace,
  type Reference,
  type PaceTarget,
} from '../../lib/pace-percent';

const scales = { km: 1, mi: KM_PER_MILE, '400m': 0.4, '200m': 0.2 };
function clock(seconds: number, decimal: boolean) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const ticks = Math.round(seconds * (decimal ? 100 : 1)) / (decimal ? 100 : 1);
  return (
    Math.floor(ticks / 60) +
    ':' +
    (ticks % 60).toFixed(decimal ? 2 : 0).padStart(decimal ? 5 : 2, '0')
  );
}

export default function PacePercent({
  estimated,
  target,
  values,
  copy,
  unit,
  onChange,
}: {
  estimated: boolean;
  target: PaceTarget;
  values: Record<Reference, number>;
  copy: WorkoutTextCopy;
  unit: Unit;
  onChange: (target: PaceTarget, pace: number) => void;
}) {
  const c = copy;
  const [reverse, setReverse] = useState(false);
  const [split, setSplit] = useState<keyof typeof scales>(
    unit === 'mile' ? 'mi' : 'km',
  );
  const [decimal, setDecimal] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const base = target.manual ?? values[target.reference];
  const goal = resolveTarget(target, values);
  const fixedGoal = useRef(goal);
  const format = (pace: number) => clock(pace * scales[split], decimal);
  function update(next: PaceTarget) {
    onChange(next, resolveTarget(next, values));
  }
  return (
    <div className="wl-percent">
      <div className="wl-grid">
        <label>
          {c.percent}
          <input
            type="number"
            onFocus={() => {
              fixedGoal.current = goal;
            }}
            min="0.1"
            max="199.9"
            step="any"
            required
            value={Number.isFinite(target.percent) ? target.percent : ''}
            onChange={(e) => {
              const percent = e.target.valueAsNumber;
              const manual =
                reverse &&
                Number.isFinite(fixedGoal.current) &&
                percent > 0 &&
                percent < 200
                  ? reversePace(fixedGoal.current, percent)
                  : target.manual;
              update({ ...target, percent, manual });
            }}
          />
        </label>
        <label>
          {c.reference}
          <select
            value={target.reference}
            onChange={(e) => {
              setTyped(null);
              setReverse(false);
              update({
                reference: e.target.value as Reference,
                percent: target.percent,
              });
            }}
          >
            {references.map((r) => (
              <option key={r} value={r}>
                {r === 'LT'
                  ? c.threshold
                  : r === 'HM'
                    ? '21.1 km'
                    : r === 'MP'
                      ? '42.2 km'
                      : r}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="wl-grid">
        <label>
          {reverse
            ? c.goalPace
            : estimated && target.manual === undefined
              ? c.estimatedPace
              : c.basePace}
          <input
            required
            placeholder="mm:ss"
            value={typed ?? format(reverse ? goal : base)}
            onChange={(e) => {
              const raw = e.target.value;
              setTyped(raw);
              const match = /^(\d{1,2}):([0-5]\d(?:[.,]\d{1,2})?)$/.exec(raw);
              const seconds = match
                ? (Number(match[1]) * 60 + Number(match[2].replace(',', '.'))) /
                  scales[split]
                : 0;
              update({
                ...target,
                manual: reverse
                  ? reversePace(seconds, target.percent)
                  : seconds,
              });
            }}
            onBlur={() => {
              if (base > 0) setTyped(null);
            }}
          />
        </label>
        <label>
          {reverse ? c.basePace : c.goalPace}
          <output>{format(reverse ? base : goal) || '...'}</output>
        </label>
      </div>
      <div className="wl-row">
        <select
          aria-label={c.pace}
          value={split}
          onChange={(e) => {
            const key = e.target.value as keyof typeof scales;
            setSplit(key);
            setTyped(null);
            setDecimal(scales[key] < 1);
          }}
        >
          {Object.keys(scales).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={decimal}
          onClick={() => setDecimal(!decimal)}
        >
          .00
        </button>
        <button
          type="button"
          aria-pressed={reverse}
          onClick={() => {
            setTyped(null);
            setReverse(!reverse);
          }}
        >
          {c.reverse}
        </button>
        {target.manual !== undefined && (
          <button
            type="button"
            onClick={() => {
              setReverse(false);
              setTyped(null);
              update({ ...target, manual: undefined });
            }}
          >
            {c.usePlan}
          </button>
        )}
      </div>
    </div>
  );
}
