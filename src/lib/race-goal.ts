import { parseIsoDate } from './marathon-build';

export interface RaceGoal {
  distance: '5K' | '10K' | '21K';
  date: string;
  start: string;
}

export function isRaceGoal(value: unknown): value is RaceGoal {
  if (!value || typeof value !== 'object') return false;
  const { distance, date, start } = value as Partial<RaceGoal>;
  return (
    (distance === '5K' || distance === '10K' || distance === '21K') &&
    typeof date === 'string' &&
    typeof start === 'string' &&
    !!parseIsoDate(date) &&
    !!parseIsoDate(start) &&
    start <= date &&
    Date.parse(date) - Date.parse(start) <= 55 * 86400000
  );
}

// Count the actual short-rep dates before race week, including a partial week.
export function hasProgression(
  goal: RaceGoal,
  weekly: import('./training-plans').WeeklyPlan,
) {
  const index = weekly.days.findIndex(
    (day) => day.kind === 'subT' && day.paceColumn === 'rep3min',
  );
  const weekday = (new Date(goal.start + 'T12:00:00').getDay() + 6) % 7;
  const first = (index - weekday + 7) % 7;
  return (
    index >= 0 &&
    Date.parse(goal.date) - Date.parse(goal.start) >= (first + 14) * 86400000
  );
}
