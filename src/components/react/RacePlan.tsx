import type { Locale } from '../../types';
import type { RaceSession } from '../../lib/race-plan';
import { raceText } from '../../i18n/race';
import { workoutText } from '../../i18n/workouts';
import './RacePlan.css';

export default function RacePlan({
  rows,
  locale,
  pick,
  restore,
}: {
  rows: RaceSession[];
  locale: Locale;
  pick: (row: RaceSession) => void;
  restore: (date: string) => void;
}) {
  const race = rows.find((r) => r.kind === 'race');
  if (!race) return null;
  const copy = raceText[locale],
    actions = workoutText[locale];
  const date = (
    iso: string,
    opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
  ) => new Date(iso + 'T12:00:00').toLocaleDateString(locale, opts);
  const weeks = [...new Set(rows.map((r) => r.week))];
  return (
    <section className="race-plan">
      <h2>
        {race.title}{' '}
        <time dateTime={race.date}>
          {date(race.date, { dateStyle: 'long' })}
        </time>
      </h2>
      <p>{rows.some((r) => r.x) ? copy.note : copy.none}</p>
      {weeks.map((week, i) => {
        const days = rows.filter((r) => r.week === week);
        const first = days[0],
          last = days[days.length - 1];
        const key = days.find((r) => r.x);
        return (
          <details key={first.date} open={i === 0}>
            <summary>
              <span>
                {date(first.date)}
                {first.date !== last.date && '–' + date(last.date)}
              </span>
              <strong>{key?.title ?? first.phase}</strong>
            </summary>
            {days.map((row) => (
              <div
                key={row.date + (row.slot ?? '')}
                className="race-row"
                data-focus={row.kind === 'race' || row.x}
              >
                <time dateTime={row.date}>
                  {date(row.date, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </time>
                <div>
                  <strong>{row.title}</strong>
                  {row.notes && <p>{row.notes}</p>}
                </div>
                {row.originalMin !== undefined && (
                  <div className="wl-actions">
                    <button
                      type="button"
                      aria-label={actions.replace + ', ' + date(row.date)}
                      onClick={() => pick(row)}
                    >
                      {actions.replace}
                    </button>
                    {row.replaced && (
                      <button
                        type="button"
                        aria-label={actions.restore + ', ' + date(row.date)}
                        onClick={() => restore(row.date)}
                      >
                        {actions.restore}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </details>
        );
      })}
    </section>
  );
}
