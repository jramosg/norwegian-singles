import { useEffect, useState } from 'react';
import type { WorkoutBuilderCopy } from '../../i18n/island-copy-client';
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
function validTime(value: string) {
  return (
    /^\d{1,2}:[0-5]\d$/.test(value) &&
    isValidRaceSpeed(5000, parseTime(value) ?? 0)
  );
}
export default function WorkoutBuilder({
  locale,
  copy,
}: {
  locale: Locale;
  copy: WorkoutBuilderCopy;
}) {
  const c = copy.workouts;
  const [unit, setUnit] = useState<Unit>('km');
  const [time, setTime] = useState('25:00');
  const [raceTime, setRaceTime] = useState(time);
  const { paces, input } = createPlan({
    raceDistance: '5K',
    raceTime,
    weeklyHours: 6,
    unit,
  });
  const [workouts, setWorkouts] = useState<Workout[]>();
  const valid = validTime(time);
  const [day, setDay] = useState(getLocalTodayISO);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(settingsKey) ?? 'null');
      if (saved && validTime(saved.raceTime)) {
        setTime(saved.raceTime);
        setRaceTime(saved.raceTime);
        if (saved.unit === 'mile') setUnit('mile');
      }
    } catch {
      /* Local settings are optional. */
    }
    setWorkouts(loadLibrary(paces.easy).workouts);
  }, []);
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
