import { useId, useState } from 'react';
import type {
  Locale,
  MarathonTuneUpRace,
  TuneUpRaceDistance,
} from '../../types';
import {
  areSameTuneUpList,
  diffIsoDays,
  getDefaultTuneUps,
  getTuneUpDateBounds,
  MAX_TUNE_UP_RACES,
  normalizeMarathonTuneUps,
  shiftIsoDate,
  TUNE_UP_DISTANCES,
  validateTuneUpCandidate,
  type TuneUpValidationError,
  type TuneUpWarning,
} from '../../lib/marathon-tuneups';
import { marathonTuneUpCopy } from '../../i18n/marathon-build';
import './MarathonTuneUpEditor.css';

interface Props {
  marathonDate: string;
  totalWeeks: number;
  tuneUps: MarathonTuneUpRace[] | undefined;
  onChange: (next: MarathonTuneUpRace[] | undefined) => void;
  locale: Locale;
}

function formatShortDate(isoDate: string, locale: Locale): string {
  const localeCode = locale === 'en' ? 'en-GB' : locale;
  const d = new Date(`${isoDate}T12:00:00`);
  return d.toLocaleDateString(localeCode, {
    day: 'numeric',
    month: 'short',
  });
}

function suggestNextRaceDate(
  existing: readonly MarathonTuneUpRace[],
  marathonDate: string,
  totalWeeks: number,
  bounds: { buildStart: string; minDate: string; maxDate: string },
): string {
  const taken = new Set(existing.map((r) => r.date));
  // Prefer sensible defaults: 4 wks out, 6 wks out, 3 wks out, 5 wks out, or 1 day before Week 1 for 3-week builds
  const candidates =
    totalWeeks <= 3
      ? [
          shiftIsoDate(bounds.buildStart, -1),
          shiftIsoDate(marathonDate, -14),
          shiftIsoDate(marathonDate, -10),
        ]
      : [
          shiftIsoDate(marathonDate, -28),
          shiftIsoDate(marathonDate, -42),
          shiftIsoDate(marathonDate, -21),
          shiftIsoDate(marathonDate, -35),
          shiftIsoDate(marathonDate, -14),
        ];
  for (const date of candidates) {
    if (date >= bounds.minDate && date <= bounds.maxDate && !taken.has(date)) {
      return date;
    }
  }
  return bounds.maxDate;
}

export default function MarathonTuneUpEditor({
  marathonDate,
  totalWeeks,
  tuneUps,
  onChange,
  locale,
}: Props) {
  const copy = marathonTuneUpCopy[locale];
  const bounds = getTuneUpDateBounds(marathonDate, totalWeeks);
  const defaultRaces = getDefaultTuneUps(marathonDate, totalWeeks);
  const activeRaces =
    tuneUps === undefined
      ? defaultRaces
      : normalizeMarathonTuneUps(tuneUps, marathonDate, totalWeeks);

  const isBookDefault =
    tuneUps === undefined || areSameTuneUpList(activeRaces, defaultRaces);
  const isSkipped =
    tuneUps !== undefined &&
    activeRaces.length === 0 &&
    defaultRaces.length > 0;
  const isShortenedWithoutDefaults =
    defaultRaces.length === 0 && activeRaces.length === 0;

  const [open, setOpen] = useState(false);
  const [newDistance, setNewDistance] = useState<TuneUpRaceDistance>(() =>
    activeRaces.some((r) => r.distance === '21K') ? '10K' : '21K',
  );
  const [newDate, setNewDate] = useState<string>(() =>
    bounds
      ? suggestNextRaceDate(activeRaces, marathonDate, totalWeeks, bounds)
      : '',
  );
  const [errorCode, setErrorCode] = useState<TuneUpValidationError | null>(
    null,
  );
  const panelId = useId();
  const addDistanceId = useId();
  const addDateId = useId();
  const errorId = useId();

  if (!bounds) return null;

  const commitRaces = (next: MarathonTuneUpRace[]) => {
    const normalized = normalizeMarathonTuneUps(next, marathonDate, totalWeeks);
    if (
      areSameTuneUpList(normalized, defaultRaces) &&
      defaultRaces.length > 0
    ) {
      onChange(undefined);
    } else if (normalized.length === 0 && defaultRaces.length === 0) {
      onChange(undefined);
    } else {
      onChange(normalized);
    }
    setErrorCode(null);
  };

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        setNewDate(
          suggestNextRaceDate(activeRaces, marathonDate, totalWeeks, bounds),
        );
        setNewDistance(
          activeRaces.some((r) => r.distance === '21K') ? '10K' : '21K',
        );
        setErrorCode(null);
      }
      return nextOpen;
    });
  };

  const handleSkipAll = () => {
    onChange(defaultRaces.length === 0 ? undefined : []);
    setErrorCode(null);
  };

  const handleRestoreDefaults = () => {
    onChange(undefined);
    setErrorCode(null);
  };

  const handleRemove = (index: number) => {
    commitRaces(activeRaces.filter((_, i) => i !== index));
  };

  const handleUpdateDistance = (
    index: number,
    distance: TuneUpRaceDistance,
  ) => {
    const next = activeRaces.map((race, i) =>
      i === index ? { ...race, distance } : race,
    );
    commitRaces(next);
  };

  const handleUpdateDate = (index: number, date: string) => {
    const validation = validateTuneUpCandidate({
      date,
      existingRaces: activeRaces,
      marathonDate,
      totalWeeks,
      ignoreIndex: index,
    });
    if (validation) {
      setErrorCode(validation);
      return;
    }
    const next = activeRaces.map((race, i) =>
      i === index ? { ...race, date } : race,
    );
    commitRaces(next);
  };

  const handleAddRace = () => {
    const validation = validateTuneUpCandidate({
      date: newDate,
      existingRaces: activeRaces,
      marathonDate,
      totalWeeks,
    });
    if (validation) {
      setErrorCode(validation);
      return;
    }
    const next = [...activeRaces, { date: newDate, distance: newDistance }];
    commitRaces(next);
    const normalized = normalizeMarathonTuneUps(next, marathonDate, totalWeeks);
    setNewDate(
      suggestNextRaceDate(normalized, marathonDate, totalWeeks, bounds),
    );
  };

  const summaryText = isSkipped
    ? copy.summarySkipped
    : isBookDefault
      ? copy.summaryDefault(activeRaces.length)
      : copy.summaryCustom(activeRaces.length);

  const timingTagFor = (race: MarathonTuneUpRace) => {
    if (race.date < bounds.buildStart) return copy.priorTag;
    const days = diffIsoDays(marathonDate, race.date);
    return copy.daysBeforeTag(days);
  };

  return (
    <div className="mbt-root">
      <div className="mbt-bar">
        <div className="mbt-bar-title">
          <span className="mbt-heading">{copy.heading}</span>
          <span className="mbt-status">{summaryText}</span>
        </div>
        <div className="mbt-bar-actions">
          {!open && activeRaces.length > 0 && (
            <button
              type="button"
              className="mbt-link-btn"
              onClick={handleSkipAll}
            >
              {copy.skipAllButton}
            </button>
          )}
          {!open && isSkipped && defaultRaces.length > 0 && (
            <button
              type="button"
              className="mbt-link-btn"
              onClick={handleRestoreDefaults}
            >
              {copy.restoreDefaultsButton}
            </button>
          )}
          <button
            type="button"
            className={`mbt-toggle-btn ${open ? 'is-open' : ''}`}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={handleToggleOpen}
          >
            {open
              ? copy.doneButton
              : activeRaces.length === 0
                ? copy.addRaceShort
                : copy.editButton}
          </button>
        </div>
      </div>

      {!open && activeRaces.length > 0 && (
        <div className="mbt-chips" role="list">
          {activeRaces.map((race) => (
            <button
              key={race.date}
              type="button"
              role="listitem"
              className="mbt-chip"
              onClick={handleToggleOpen}
            >
              <span className="mbt-chip-dot" aria-hidden="true" />
              <span className="mbt-chip-dist">
                {copy.distances[race.distance]}
              </span>
              <span className="mbt-chip-date">
                {formatShortDate(race.date, locale)}
              </span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <div id={panelId} className="mbt-panel">
          <div className="mbt-toolbar">
            <button
              type="button"
              className="mbt-tool-btn"
              disabled={activeRaces.length === 0}
              onClick={handleSkipAll}
            >
              {copy.skipAllButton}
            </button>
            {defaultRaces.length > 0 && (
              <button
                type="button"
                className="mbt-tool-btn"
                disabled={isBookDefault}
                onClick={handleRestoreDefaults}
              >
                {copy.restoreDefaultsButton}
              </button>
            )}
          </div>

          {activeRaces.length === 0 ? (
            <p className="mbt-empty">
              {isShortenedWithoutDefaults
                ? copy.emptyShortened
                : copy.emptySkipped}
            </p>
          ) : (
            <div className="mbt-list">
              {activeRaces.map((race, idx) => {
                const dateLabel = formatShortDate(race.date, locale);
                const isPrior = race.date < bounds.buildStart;
                return (
                  <div key={`${race.date}-${idx}`} className="mbt-row">
                    <select
                      className="mbt-select"
                      aria-label={`${copy.distanceLabel} (${dateLabel})`}
                      value={race.distance}
                      onChange={(e) =>
                        handleUpdateDistance(
                          idx,
                          e.target.value as TuneUpRaceDistance,
                        )
                      }
                    >
                      {TUNE_UP_DISTANCES.map((dist) => (
                        <option key={dist} value={dist}>
                          {copy.distances[dist]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="mbt-date"
                      aria-label={`${copy.dateLabel} (${copy.distances[race.distance]})`}
                      value={race.date}
                      min={bounds.minDate}
                      max={bounds.maxDate}
                      onChange={(e) => handleUpdateDate(idx, e.target.value)}
                    />
                    <span
                      className={`mbt-timing ${isPrior ? 'mbt-timing--prior' : ''}`}
                    >
                      {timingTagFor(race)}
                    </span>
                    <button
                      type="button"
                      className="mbt-remove-btn"
                      aria-label={copy.removeRaceAria(
                        copy.distances[race.distance],
                        dateLabel,
                      )}
                      onClick={() => handleRemove(idx)}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {activeRaces.length < MAX_TUNE_UP_RACES && (
            <div className="mbt-add-section">
              <div className="mbt-add-row">
                <div className="mbt-add-field">
                  <label htmlFor={addDistanceId}>{copy.distanceLabel}</label>
                  <select
                    id={addDistanceId}
                    className="mbt-select"
                    value={newDistance}
                    onChange={(e) =>
                      setNewDistance(e.target.value as TuneUpRaceDistance)
                    }
                  >
                    {TUNE_UP_DISTANCES.map((dist) => (
                      <option key={dist} value={dist}>
                        {copy.distances[dist]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbt-add-field">
                  <label htmlFor={addDateId}>{copy.dateLabel}</label>
                  <input
                    id={addDateId}
                    type="date"
                    className="mbt-date"
                    value={newDate}
                    min={bounds.minDate}
                    max={bounds.maxDate}
                    aria-invalid={errorCode ? 'true' : undefined}
                    aria-describedby={errorCode ? errorId : undefined}
                    onChange={(e) => {
                      setNewDate(e.target.value);
                      if (errorCode) setErrorCode(null);
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="mbt-add-btn"
                  onClick={handleAddRace}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>{copy.addRaceButton}</span>
                </button>
              </div>
              {errorCode && (
                <p id={errorId} className="mbt-error" role="alert">
                  {copy.errors[errorCode]}
                </p>
              )}
              {totalWeeks < 15 && <p className="mbt-hint">{copy.priorHint}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MarathonTuneUpWarnings({
  warnings,
  locale,
}: {
  warnings: readonly TuneUpWarning[];
  locale: Locale;
}) {
  if (warnings.length === 0) return null;
  const copy = marathonTuneUpCopy[locale];

  return (
    <div className="pv-recovery-warning mb-warning" role="status">
      <svg
        className="pv-warning-icon"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <div className="pv-warning-text">
        <strong className="pv-warning-title">{copy.warningsTitle}</strong>
        {warnings.map((warning, idx) => {
          const raceLabel = `${copy.distances[warning.race.distance]} (${formatShortDate(warning.race.date, locale)})`;
          let message: string;
          if (warning.code === 'taper_conflict') {
            message = copy.warningTaperConflict(raceLabel, warning.daysGap);
          } else if (warning.code === 'close_to_marathon') {
            message = copy.warningCloseToMarathon(raceLabel, warning.daysGap);
          } else {
            const otherLabel = warning.otherRace
              ? `${copy.distances[warning.otherRace.distance]} (${formatShortDate(warning.otherRace.date, locale)})`
              : '';
            message = copy.warningRacesTooClose(
              raceLabel,
              otherLabel,
              warning.daysGap,
            );
          }
          return (
            <span key={idx} className="pv-warning-body">
              {message}
            </span>
          );
        })}
      </div>
    </div>
  );
}
