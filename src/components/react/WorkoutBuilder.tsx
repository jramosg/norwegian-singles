import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { workoutText } from '../../i18n/workouts';
import type { Locale, Unit } from '../../types';
import { createPlan } from '../../lib/plan-generator';
import { parseTime } from '../../lib/paces';
import { getLocalTodayISO, isValidRaceSpeed } from '../../lib/race-validation';
import {
  loadLibrary,
  saveLibrary,
  type Workout,
} from '../../lib/custom-workouts';
import WorkoutLibrary from './WorkoutLibrary';
import CalendarExport from './CalendarExport';

const settingsKey = 'nsm-workout-builder';
const subscribeNoop = () => () => {};

function validTime(value: string) {
  return (
    /^\d{1,2}:[0-5]\d$/.test(value) &&
    isValidRaceSpeed(5000, parseTime(value) ?? 0)
  );
}

function readSavedSettings(): { raceTime: string; unit: Unit } {
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? 'null');
    if (saved && validTime(saved.raceTime)) {
      return {
        raceTime: saved.raceTime,
        unit: saved.unit === 'mile' ? 'mile' : 'km',
      };
    }
  } catch {
    /* Local settings are optional. */
  }
  return { raceTime: '25:00', unit: 'km' };
}

export default function WorkoutBuilder({ locale }: { locale: Locale }) {
  const c = workoutText[locale];
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const initialState = useMemo(() => {
    if (!hydrated) return null;
    const settings = readSavedSettings();
    const initialPlan = createPlan({
      raceDistance: '5K',
      raceTime: settings.raceTime,
      weeklyHours: 6,
      unit: settings.unit,
    });
    return {
      ...settings,
      workouts: loadLibrary(initialPlan.paces.easy).workouts,
    };
  }, [hydrated]);
  const [unitOverride, setUnit] = useState<Unit | null>(null);
  const [timeOverride, setTime] = useState<string | null>(null);
  const [raceTimeOverride, setRaceTime] = useState<string | null>(null);
  const [workoutsOverride, setWorkouts] = useState<Workout[] | null>(null);
  const unit = unitOverride ?? initialState?.unit ?? 'km';
  const time = timeOverride ?? initialState?.raceTime ?? '25:00';
  const raceTime = raceTimeOverride ?? initialState?.raceTime ?? '25:00';
  const workouts = workoutsOverride ?? initialState?.workouts;
  const { paces, input } = createPlan({
    raceDistance: '5K',
    raceTime,
    weeklyHours: 6,
    unit,
  });
  const valid = validTime(time);
  const [day, setDay] = useState(getLocalTodayISO);
  useEffect(() => {
    if (!workouts) return;
    try {
      localStorage.setItem(settingsKey, JSON.stringify({ raceTime, unit }));
    } catch {
      /* Keep editing in memory. */
    }
  }, [raceTime, unit, workouts]);
  if (!workouts) return null;
  return (
    <div className="builder-body">
      <div className="wl builder-settings">
        <label>
          5K (mm:ss)
          <input
            value={time}
            aria-invalid={!valid}
            onChange={(e) => {
              const value = e.target.value;
              setTime(value);
              if (validTime(value)) setRaceTime(value);
            }}
          />
        </label>
        <label>
          {c.pace}
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as Unit)}
          >
            <option value="km">min/km</option>
            <option value="mile">min/mi</option>
          </select>
        </label>
        {!valid && <span role="alert">{c.invalid}</span>}
      </div>
      <WorkoutLibrary
        input={input}
        locale={locale}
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
              input={input}
              locale={locale}
              unit={unit}
              paces={paces}
            />
          )
        }
      />
    </div>
  );
}
