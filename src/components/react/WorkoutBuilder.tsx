import { loadPlanWithStatus } from '../../lib/storage';
import { useEffect, useState } from 'react';
import type { WorkoutBuilderCopy } from '../../i18n/island-copy-client';
import type { Locale, Unit, RaceDistance } from '../../types';
import { getLocalTodayISO } from '../../lib/race-validation';
import { convertPaceString, formatPace } from '../../lib/paces';
import {
  builderFitness,
  defaultFitness,
  readFitness,
} from '../../lib/builder-fitness';
import {
  parseCustomDistance,
  resolveDistanceMeters,
  VDOT_DISTANCES,
  encodeVdotQuery,
  type VdotInputMode,
  type VdotQueryState,
} from '../../lib/vdot-report';
import {
  loadLibrary,
  saveLibrary,
  type Workout,
} from '../../lib/custom-workouts';
import WorkoutLibrary from './WorkoutLibrary';
import CalendarExport from './CalendarExport';

const settingsKey = 'nsm-workout-builder';
export default function WorkoutBuilder({
  locale,
  copy,
}: {
  locale: Locale;
  copy: WorkoutBuilderCopy;
}) {
  const c = copy.vdot;
  const [state, setState] = useState(defaultFitness);
  const [last, setLast] = useState(defaultFitness);
  const [workouts, setWorkouts] = useState<Workout[]>();
  const [day, setDay] = useState(getLocalTodayISO);
  const result = builderFitness(state);
  const valid = !!result;
  const { input, paces, report, equivalents } = result ?? builderFitness(last)!;
  const { unit, distance, mode } = state;
  useEffect(() => {
    let stored = null;
    try {
      stored = localStorage.getItem(settingsKey);
    } catch {
      /* Storage is optional. */
    }
    const { plan } = loadPlanWithStatus({ clearCorrupt: false });
    const initial = readFitness(location.search, stored, plan?.input);
    setState(initial);
    setLast(initial);
    setWorkouts(loadLibrary(builderFitness(initial)!.paces.easy).workouts);
  }, []);
  function update(patch: Partial<VdotQueryState>) {
    const next = { ...state, ...patch };
    setState(next);
    if (builderFitness(next)) {
      setLast(next);
      try {
        localStorage.setItem(
          settingsKey,
          JSON.stringify(encodeVdotQuery(next)),
        );
      } catch {
        /* Keep the current settings in memory. */
      }
      if (location.search)
        history.replaceState(null, '', location.pathname + location.hash);
    }
  }
  if (!workouts) return null;
  const custom = mode !== 'vdot' && distance === 'custom';
  const invalidDistance =
    custom &&
    !resolveDistanceMeters(
      distance,
      parseCustomDistance(state.customDistance ?? ''),
      state.customUnit,
    );
  return (
    <div className="builder-body">
      <section className="wl builder-settings" aria-label={c.calcTitle}>
        <label>
          {c.modes.label}
          <select
            value={mode}
            onChange={(e) => {
              const next = e.target.value as VdotInputMode;
              update(
                valid
                  ? { mode: next, [next]: equivalents[next] }
                  : { mode: next },
              );
            }}
          >
            {(['time', 'pace', 'vdot'] as const).map((m) => (
              <option key={m} value={m}>
                {c.modes[m]}
              </option>
            ))}
          </select>
        </label>
        {mode !== 'vdot' && (
          <label>
            {c.distance}
            <select
              value={distance}
              onChange={(e) =>
                update({ distance: e.target.value as RaceDistance })
              }
            >
              {([...VDOT_DISTANCES, 'custom'] as const).map((d) => (
                <option key={d} value={d}>
                  {c.distances[d]}
                </option>
              ))}
            </select>
          </label>
        )}
        {custom && (
          <div className="builder-custom">
            <label htmlFor="builder-distance">{c.customDistance}</label>
            <span className="builder-distance">
              <input
                id="builder-distance"
                aria-invalid={invalidDistance}
                inputMode="decimal"
                placeholder={c.customDistancePlaceholder}
                value={state.customDistance ?? ''}
                onChange={(e) => update({ customDistance: e.target.value })}
              />
              <select
                aria-label={c.customDistance + ' (km / mi)'}
                value={state.customUnit}
                onChange={(e) => update({ customUnit: e.target.value as Unit })}
              >
                <option value="km">km</option>
                <option value="mile">mi</option>
              </select>
            </span>
          </div>
        )}
        <label>
          {mode === 'vdot' ? c.vdotInput : c[mode]}
          <input
            inputMode={mode === 'vdot' ? 'decimal' : 'text'}
            placeholder={
              mode === 'vdot'
                ? c.vdotPlaceholder
                : mode === 'pace'
                  ? c.pacePlaceholder
                  : c.timePlaceholder
            }
            value={state[mode]}
            aria-invalid={!valid && !invalidDistance}
            onChange={(e) => update({ [mode]: e.target.value })}
          />
        </label>
        <label>
          {c.unit}
          <select
            value={unit}
            onChange={(e) => {
              const to = e.target.value as Unit;
              update({
                unit: to,
                pace: convertPaceString(state.pace, unit, to),
              });
            }}
          >
            <option value="km">min/km</option>
            <option value="mile">min/mi</option>
          </select>
        </label>
        {valid ? (
          <output>
            {mode !== 'vdot' && <strong>VDOT {report.vdot} · </strong>}
            {c.zones.threshold.name} {formatPace(report.paces.threshold, unit)}/
            {unit === 'km' ? 'km' : 'mi'}
            {!report.inTableRange && <small>{c.outOfRange}</small>}
          </output>
        ) : (
          <span role="alert">
            {invalidDistance
              ? c.invalidCustomDistance
              : mode === 'vdot'
                ? c.invalidVdot
                : mode === 'pace'
                  ? c.invalidPace
                  : c.invalidTime}
          </span>
        )}
      </section>
      <WorkoutLibrary
        vdot={report.vdot}
        input={input}
        locale={locale}
        copy={copy}
        paces={paces}
        unit={unit}
        workouts={workouts}
        disabled={!valid}
        save={(items) => {
          if (!saveLibrary({ ...loadLibrary(paces.easy), workouts: items }))
            return false;
          setWorkouts(items);
          return true;
        }}
        renderExport={(w) =>
          valid && (
            <CalendarExport
              key={JSON.stringify(w) + unit}
              defaultOpen
              day={day}
              setDay={setDay}
              standalone={w}
              builder={copy.builder}
              input={input}
              locale={locale}
              copy={copy}
              unit={unit}
              paces={paces}
            />
          )
        }
      />
    </div>
  );
}
