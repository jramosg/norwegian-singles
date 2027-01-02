/**
 * ProgressTab: React component
 * Displays the 6-week retest cycle, inline retest logger, weekly adherence bars,
 * retest history with pace deltas, and JSON backup export/import controls.
 */

import React, { useEffect, useRef, useState } from 'react';
import type {
  FitnessInputMode,
  Locale,
  RaceDistance,
  SavedPlan,
  Unit,
} from '../../types';
import { useTranslations } from '../../i18n/ui';
import {
  convertDistanceString,
  convertPaceString,
  formatPace,
  formatTime,
  formatTimeInput,
} from '../../lib/paces';
import {
  maxCustomDistanceForUnit,
  minCustomDistanceForUnit,
} from '../../lib/training-form-validation';
import type { WeeklyPlan } from '../../lib/training-plans';
import {
  applyRetest,
  createBackupPayload,
  formatIsoWeekLabel,
  formatSignedSecondsDelta,
  getRecentIsoWeekKeys,
  getRetestCycleStatus,
  getRetestDelta,
  getRetestHistoryEntries,
  getWeekAdherence,
  isThresholdInput,
  parseAndValidateBackup,
  type BackupErrorCode,
} from '../../lib/training-log';

interface Props {
  plan: SavedPlan;
  weekly: WeeklyPlan;
  unit: Unit;
  unitLabel: string;
  locale: Locale;
  storageWarning: boolean;
  onPlanUpdated: (nextPlan: SavedPlan) => void;
}

const RACE_DISTANCE_OPTIONS: ReadonlyArray<{
  value: RaceDistance;
  labels: Record<Locale, string>;
}> = [
  {
    value: '5K',
    labels: {
      en: '5K',
      es: '5K',
      ko: '5K',
      de: '5K',
      fr: '5K',
      it: '5K',
      'pt-BR': '5K',
    },
  },
  {
    value: '10K',
    labels: {
      en: '10K',
      es: '10K',
      ko: '10K',
      de: '10K',
      fr: '10K',
      it: '10K',
      'pt-BR': '10K',
    },
  },
  {
    value: '15K',
    labels: {
      en: '15K',
      es: '15K',
      ko: '15K',
      de: '15K',
      fr: '15K',
      it: '15K',
      'pt-BR': '15K',
    },
  },
  {
    value: '21K',
    labels: {
      en: 'Half-Marathon',
      es: 'Media maratón',
      ko: '하프 마라톤',
      de: 'Halbmarathon',
      fr: 'Semi-marathon',
      it: 'Mezza maratona',
      'pt-BR': 'Meia maratona',
    },
  },
  {
    value: '42K',
    labels: {
      en: 'Marathon',
      es: 'Maratón',
      ko: '마라톤',
      de: 'Marathon',
      fr: 'Marathon',
      it: 'Maratona',
      'pt-BR': 'Maratona',
    },
  },
  {
    value: '3K',
    labels: {
      en: '3K',
      es: '3K',
      ko: '3K',
      de: '3K',
      fr: '3K',
      it: '3K',
      'pt-BR': '3K',
    },
  },
  {
    value: '2MI',
    labels: {
      en: '2Mi',
      es: '2 mi',
      ko: '2마일',
      de: '2 mi',
      fr: '2 mi',
      it: '2Mi',
      'pt-BR': '2Mi',
    },
  },
  {
    value: '3200M',
    labels: {
      en: '3200m',
      es: '3200 m',
      ko: '3200m',
      de: '3200 m',
      fr: '3200 m',
      it: '3200m',
      'pt-BR': '3200m',
    },
  },
  {
    value: '1MI',
    labels: {
      en: '1Mi',
      es: '1 mi',
      ko: '1마일',
      de: '1 mi',
      fr: '1 mi',
      it: '1Mi',
      'pt-BR': '1Mi',
    },
  },
  {
    value: '1600M',
    labels: {
      en: '1600m',
      es: '1600 m',
      ko: '1600m',
      de: '1600 m',
      fr: '1600 m',
      it: '1600m',
      'pt-BR': '1600m',
    },
  },
  {
    value: '1500M',
    labels: {
      en: '1500m',
      es: '1500 m',
      ko: '1500m',
      de: '1500 m',
      fr: '1500 m',
      it: '1500m',
      'pt-BR': '1500m',
    },
  },
  {
    value: 'custom',
    labels: {
      en: 'Other',
      es: 'Otra',
      ko: '기타',
      de: 'Andere',
      fr: 'Autre',
      it: 'Altra',
      'pt-BR': 'Outra',
    },
  },
];

export default function ProgressTab({
  plan,
  weekly,
  unit,
  unitLabel,
  locale,
  storageWarning,
  onPlanUpdated,
}: Props) {
  const t = useTranslations(locale);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const planIsThreshold = isThresholdInput(plan.input);

  const [retestOpen, setRetestOpen] = useState(false);
  const [retestMode, setRetestMode] = useState<FitnessInputMode>(
    planIsThreshold ? 'threshold' : 'race',
  );
  const [raceDistance, setRaceDistance] = useState<RaceDistance>('5K');
  const [raceTime, setRaceTime] = useState('');
  const [customDistance, setCustomDistance] = useState('');
  const [customDistanceUnit, setCustomDistanceUnit] = useState<Unit>(unit);
  const [thresholdPace, setThresholdPace] = useState('');
  const [thresholdPaceUnit, setThresholdPaceUnit] = useState<Unit>(
    plan.input.thresholdPaceUnit ?? unit,
  );
  const [retestError, setRetestError] = useState<string | null>(null);
  const [retestNotice, setRetestNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!customDistance.trim()) {
      setCustomDistanceUnit(unit);
    }
    if (!thresholdPace.trim()) {
      setThresholdPaceUnit(unit);
    }
  }, [unit]);

  const [backupFeedback, setBackupFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const now = new Date();
  const cycle = getRetestCycleStatus(plan, now);
  const recentWeeks = getRecentIsoWeekKeys(plan.workoutLog, now, 3, 6);
  const historyEntries = getRetestHistoryEntries(plan);
  const shortUnit = unit === 'km' ? '/km' : '/mi';
  const localeCode = locale === 'en' ? 'en-US' : locale;

  const cycleSubtitle = cycle.isDue
    ? t('progress.cycleDue').replaceAll('{total}', String(cycle.totalDays))
    : t('progress.cycleStatus')
        .replace('{elapsed}', String(cycle.elapsedDays))
        .replace('{total}', String(cycle.totalDays))
        .replace('{remaining}', String(cycle.remainingDays));

  const formatEntryDate = (isoDate: string) => {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString(localeCode, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleCustomDistanceUnitChange = (nextUnit: Unit) => {
    if (nextUnit === customDistanceUnit) return;
    setCustomDistance((prev) =>
      convertDistanceString(prev, customDistanceUnit, nextUnit),
    );
    setCustomDistanceUnit(nextUnit);
  };

  const handleThresholdPaceUnitChange = (nextUnit: Unit) => {
    if (nextUnit === thresholdPaceUnit) return;
    setThresholdPace((prev) =>
      convertPaceString(prev, thresholdPaceUnit, nextUnit),
    );
    setThresholdPaceUnit(nextUnit);
  };

  const handleRetestSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setRetestError(null);
    setRetestNotice(null);

    try {
      const updated =
        retestMode === 'threshold'
          ? applyRetest(plan, {
              inputMode: 'threshold',
              thresholdPace,
              thresholdPaceUnit,
            })
          : applyRetest(plan, {
              inputMode: 'race',
              raceDistance,
              raceTime,
              customDistance:
                raceDistance === 'custom'
                  ? parseFloat(customDistance)
                  : undefined,
              customDistanceUnit,
            });
      onPlanUpdated(updated);
      setRetestOpen(false);
      setRaceTime('');
      setCustomDistance('');
      setThresholdPace('');
      setRetestNotice(t('progress.retestSaved'));
    } catch {
      setRetestError(
        retestMode === 'threshold'
          ? t('progress.retestThresholdError')
          : t('progress.retestError'),
      );
    }
  };

  const handleExportJson = () => {
    setBackupFeedback(null);
    const payload = createBackupPayload(plan);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `norwegian-singles-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const errorMessageForCode = (code: BackupErrorCode): string => {
    switch (code) {
      case 'invalid_json':
        return t('progress.importErrorInvalidJson');
      case 'invalid_timestamp':
        return t('progress.importErrorInvalidTimestamp');
      case 'invalid_range':
        return t('progress.importErrorInvalidRange');
      default:
        return t('progress.importErrorInvalidSchema');
    }
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackupFeedback(null);
    try {
      const text = await file.text();
      const result = parseAndValidateBackup(text);
      if (!result.ok) {
        setBackupFeedback({
          kind: 'error',
          message: errorMessageForCode(result.errorCode),
        });
        return;
      }
      onPlanUpdated(result.plan);
      setBackupFeedback({
        kind: 'success',
        message: t('progress.importSuccess'),
      });
    } catch {
      setBackupFeedback({
        kind: 'error',
        message: t('progress.importErrorInvalidJson'),
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const includeHours =
    raceDistance === '42K' ||
    raceDistance === '21K' ||
    raceDistance === '15K' ||
    raceDistance === 'custom';

  return (
    <div className="pr-root">
      {storageWarning && (
        <div className="pr-banner pr-banner--warn" role="status">
          {t('progress.storageWarning')}
        </div>
      )}

      {/* Card 1: 6-week retest cycle */}
      <section className="pr-card" aria-labelledby="pr-cycle-heading">
        <div className="pr-cycle-top">
          <div className="pr-cycle-info">
            <h2 id="pr-cycle-heading" className="pr-card-title">
              {t('progress.cycleTitle')}
            </h2>
            <p className="pr-cycle-sub">{cycleSubtitle}</p>
            <div
              className="pr-bar-track"
              role="progressbar"
              aria-label={t('progress.cycleProgressAria')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={cycle.progressPercent}
            >
              <div
                className="pr-bar-fill"
                style={{ width: `${cycle.progressPercent}%` }}
              />
            </div>
          </div>
          <div className="pr-cycle-action">
            <button
              type="button"
              className="pr-btn-primary"
              onClick={() => {
                if (!retestOpen) {
                  setRetestMode(planIsThreshold ? 'threshold' : 'race');
                  if (!customDistance.trim()) setCustomDistanceUnit(unit);
                  if (!thresholdPace.trim()) {
                    setThresholdPaceUnit(plan.input.thresholdPaceUnit ?? unit);
                  }
                }
                setRetestOpen((open) => !open);
                setRetestError(null);
                setRetestNotice(null);
              }}
              aria-expanded={retestOpen}
            >
              {t('progress.logRetest')}
            </button>
          </div>
        </div>

        {retestNotice && (
          <p className="pr-feedback pr-feedback--ok" role="status">
            {retestNotice}
          </p>
        )}

        {retestOpen && (
          <form
            className="pr-retest-form"
            onSubmit={handleRetestSubmit}
            noValidate
          >
            <div
              className="pr-mode-toggle"
              role="group"
              aria-label={t('progress.retestModeAria')}
            >
              {(
                [
                  { value: 'race', label: t('progress.retestModeRace') },
                  {
                    value: 'threshold',
                    label: t('progress.retestModeThreshold'),
                  },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  aria-pressed={retestMode === mode.value}
                  className={`pr-mode-btn${retestMode === mode.value ? ' is-active' : ''}`}
                  onClick={() => {
                    setRetestMode(mode.value);
                    setRetestError(null);
                  }}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {retestMode === 'threshold' ? (
              <div className="pr-retest-fields">
                <label className="pr-field">
                  <span className="pr-field-label">
                    {t('progress.retestThresholdPace')}
                  </span>
                  <div className="pr-custom-row">
                    <input
                      type="text"
                      inputMode="numeric"
                      className="pr-input pr-input--mono"
                      value={thresholdPace}
                      onChange={(e) =>
                        setThresholdPace(formatTimeInput(e.target.value, false))
                      }
                      placeholder={
                        thresholdPaceUnit === 'mile' ? '6:50' : '4:15'
                      }
                      required
                    />
                    <select
                      className="pr-input pr-unit-select"
                      value={thresholdPaceUnit}
                      onChange={(e) =>
                        handleThresholdPaceUnitChange(e.target.value as Unit)
                      }
                      aria-label={t('progress.retestThresholdUnit')}
                    >
                      <option value="km">/km</option>
                      <option value="mile">/mi</option>
                    </select>
                  </div>
                </label>
              </div>
            ) : (
              <div className="pr-retest-fields">
                <label className="pr-field">
                  <span className="pr-field-label">
                    {t('progress.retestDistance')}
                  </span>
                  <select
                    className="pr-input"
                    value={raceDistance}
                    onChange={(e) =>
                      setRaceDistance(e.target.value as RaceDistance)
                    }
                  >
                    {RACE_DISTANCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.labels[locale]}
                      </option>
                    ))}
                  </select>
                </label>

                {raceDistance === 'custom' && (
                  <label className="pr-field">
                    <span className="pr-field-label">
                      {t('progress.retestCustomDistance')}
                    </span>
                    <div className="pr-custom-row">
                      <input
                        type="number"
                        step="0.1"
                        min={minCustomDistanceForUnit(customDistanceUnit)}
                        max={maxCustomDistanceForUnit(customDistanceUnit)}
                        className="pr-input"
                        value={customDistance}
                        onChange={(e) => setCustomDistance(e.target.value)}
                        placeholder={
                          customDistanceUnit === 'km' ? '5.0' : '3.1'
                        }
                        required
                      />
                      <select
                        className="pr-input pr-unit-select"
                        value={customDistanceUnit}
                        onChange={(e) =>
                          handleCustomDistanceUnitChange(e.target.value as Unit)
                        }
                        aria-label={t('form.unit')}
                      >
                        <option value="km">{t('unit.km')}</option>
                        <option value="mile">{t('unit.mile')}</option>
                      </select>
                    </div>
                  </label>
                )}

                <label className="pr-field">
                  <span className="pr-field-label">
                    {t('progress.retestTime')}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="pr-input pr-input--mono"
                    value={raceTime}
                    onChange={(e) =>
                      setRaceTime(formatTimeInput(e.target.value, includeHours))
                    }
                    placeholder={
                      includeHours
                        ? 'h:mm:ss'
                        : t('progress.retestTimePlaceholder')
                    }
                    required
                  />
                </label>
              </div>
            )}

            {retestError && (
              <p className="pr-feedback pr-feedback--err" role="alert">
                {retestError}
              </p>
            )}

            <div className="pr-retest-actions">
              <button type="submit" className="pr-btn-primary">
                {t('progress.retestSubmit')}
              </button>
              <button
                type="button"
                className="pr-btn-secondary"
                onClick={() => {
                  setRetestOpen(false);
                  setRetestError(null);
                }}
              >
                {t('progress.retestCancel')}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Card 2: Weekly adherence */}
      <section className="pr-card" aria-labelledby="pr-adherence-heading">
        <h2
          id="pr-adherence-heading"
          className="pr-card-title pr-card-title--spaced"
        >
          {t('progress.adherenceTitle')}
        </h2>
        <div className="pr-weeks-list">
          {recentWeeks.map((weekKey) => {
            const completedDays = plan.workoutLog?.weeks?.[weekKey] ?? [];
            const stats = getWeekAdherence(weekly, completedDays);
            const label = formatIsoWeekLabel(
              weekKey,
              locale,
              {
                thisWeek: t('progress.thisWeek'),
                lastWeek: t('progress.lastWeek'),
                weekOf: t('progress.weekOf'),
              },
              now,
            );
            const summaryText = t('progress.weekSummary')
              .replace('{completed}', String(stats.completedCount))
              .replace('{total}', String(stats.totalWorkouts))
              .replace('{minutes}', String(stats.completedMinutes));
            const ariaLabel = t('progress.adherenceBarAria')
              .replace('{week}', label)
              .replace('{completed}', String(stats.completedCount))
              .replace('{total}', String(stats.totalWorkouts));

            return (
              <div key={weekKey} className="pr-week-row">
                <div className="pr-week-meta">
                  <span className="pr-week-label">{label}</span>
                  <span className="pr-week-stats">{summaryText}</span>
                </div>
                <div
                  className="pr-bar-track"
                  role="progressbar"
                  aria-label={ariaLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={stats.percent}
                >
                  <div
                    className="pr-bar-fill"
                    style={{ width: `${stats.percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Card 3: Retest history */}
      <section className="pr-card" aria-labelledby="pr-history-heading">
        <h2
          id="pr-history-heading"
          className="pr-card-title pr-card-title--table"
        >
          {t('progress.historyTitle')}
        </h2>
        <div className="pr-table-wrap">
          <table className="pr-table">
            <thead>
              <tr>
                <th>{t('progress.colDate')}</th>
                <th>{t('progress.col5k')}</th>
                <th>{t('progress.colSubT10')}</th>
                <th className="pr-col-right">{t('progress.colChange')}</th>
              </tr>
            </thead>
            <tbody>
              {historyEntries.map((entry, idx) => {
                const previous = historyEntries[idx + 1];
                const delta = getRetestDelta(entry, previous, unit);
                const isLatest = idx === 0;
                const deltaClass = delta
                  ? delta.improved
                    ? 'pr-delta--good'
                    : delta.fiveKDeltaSec > 0
                      ? 'pr-delta--slower'
                      : 'pr-delta--muted'
                  : 'pr-delta--muted';

                return (
                  <tr
                    key={`${entry.date}-${idx}`}
                    className={isLatest ? 'pr-row--latest' : 'pr-row--older'}
                  >
                    <td className="pr-cell-date">
                      {formatEntryDate(entry.date)}
                    </td>
                    <td className="pr-cell-mono">
                      {formatTime(entry.fiveKSeconds)}
                    </td>
                    <td className="pr-cell-mono">
                      {formatPace(entry.paces.rep10min, unit)} {unitLabel}
                    </td>
                    <td className={`pr-col-right pr-cell-mono ${deltaClass}`}>
                      {delta
                        ? `${formatSignedSecondsDelta(delta.fiveKDeltaSec)} 5K (${formatSignedSecondsDelta(delta.subT10DeltaSec)} ${shortUnit})`
                        : t('progress.baseline')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Local storage & JSON backup footer */}
      <footer className="pr-footer">
        <span className="pr-footer-note">{t('progress.storedLocally')}</span>
        <div className="pr-footer-actions">
          <button
            type="button"
            className="pr-btn-secondary"
            onClick={handleExportJson}
          >
            {t('progress.exportJson')}
          </button>
          <button
            type="button"
            className="pr-btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            {t('progress.importJson')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label={t('progress.importJson')}
            onChange={handleImportFile}
          />
        </div>
      </footer>

      {backupFeedback && (
        <p
          className={`pr-feedback pr-feedback--footer ${
            backupFeedback.kind === 'error'
              ? 'pr-feedback--err'
              : 'pr-feedback--ok'
          }`}
          role={backupFeedback.kind === 'error' ? 'alert' : 'status'}
        >
          {backupFeedback.message}
        </p>
      )}

      <style>{`
        .pr-root {
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
        }
        .pr-banner {
          padding: var(--space-3) var(--space-4);
          border-radius: var(--radius-md);
          font-size: var(--text-xs);
        }
        .pr-banner--warn {
          background: rgba(181, 101, 13, 0.08);
          border: 1px solid rgba(181, 101, 13, 0.28);
          color: var(--color-threshold);
        }
        .pr-card {
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          padding: var(--space-5) var(--space-6);
          box-shadow: var(--shadow-sm);
        }
        .pr-card-title {
          font-family: var(--font-display);
          font-size: var(--text-lg);
          font-weight: var(--font-medium);
          color: var(--color-text-primary);
          margin: 0 0 var(--space-1);
          line-height: 1.25;
        }
        .pr-card-title--spaced {
          margin-bottom: var(--space-4);
        }
        .pr-card-title--table {
          margin-bottom: var(--space-3);
        }
        .pr-cycle-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-4);
          flex-wrap: wrap;
        }
        .pr-cycle-info {
          flex: 1 1 260px;
          max-width: 440px;
        }
        .pr-cycle-sub {
          font-size: var(--text-xs);
          color: var(--color-text-secondary);
          font-variant-numeric: tabular-nums;
          margin: 0 0 var(--space-3);
        }
        .pr-cycle-action {
          flex-shrink: 0;
        }
        .pr-bar-track {
          width: 100%;
          height: 6px;
          background: var(--mist);
          border-radius: var(--radius-full);
          overflow: hidden;
        }
        .pr-bar-fill {
          height: 100%;
          background: var(--spruce);
          border-radius: var(--radius-full);
          transition: width var(--transition-base);
        }
        .pr-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-2) var(--space-4);
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-on-accent);
          background: var(--ink);
          border: 1px solid var(--ink);
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: opacity var(--transition-fast);
          white-space: nowrap;
        }
        .pr-btn-primary:hover {
          opacity: 0.9;
        }
        .pr-btn-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 6px var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-secondary);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: border-color var(--transition-fast), color var(--transition-fast);
          white-space: nowrap;
        }
        .pr-btn-secondary:hover {
          border-color: var(--color-border-accent);
          color: var(--color-text-primary);
        }
        .pr-retest-form {
          margin-top: var(--space-4);
          padding-top: var(--space-4);
          border-top: 1px solid var(--color-border);
          display: flex;
          flex-direction: column;
          gap: var(--space-3);
        }
        .pr-mode-toggle {
          display: inline-flex;
          align-self: flex-start;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-sm);
          overflow: hidden;
          background: var(--color-surface);
        }
        .pr-mode-btn {
          padding: 5px var(--space-3);
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-secondary);
          background: transparent;
          border: none;
          cursor: pointer;
          transition: background var(--transition-fast), color var(--transition-fast);
        }
        .pr-mode-btn.is-active {
          background: var(--ink);
          color: var(--color-on-accent);
        }
        .pr-retest-fields {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: var(--space-3);
        }
        .pr-field {
          display: flex;
          flex-direction: column;
          gap: var(--space-1);
        }
        .pr-field-label {
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-secondary);
        }
        .pr-custom-row {
          display: flex;
          gap: var(--space-2);
        }
        .pr-input {
          width: 100%;
          padding: var(--space-2) var(--space-3);
          font-size: var(--text-sm);
          color: var(--color-text-primary);
          background: var(--color-surface);
          border: 1px solid var(--color-border-accent);
          border-radius: var(--radius-sm);
          font-family: var(--font-sans);
        }
        .pr-input--mono {
          font-family: var(--font-mono);
          font-variant-numeric: tabular-nums;
        }
        .pr-unit-select {
          width: auto;
          flex-shrink: 0;
        }
        .pr-retest-actions {
          display: flex;
          align-items: center;
          gap: var(--space-2);
        }
        .pr-feedback {
          margin: var(--space-2) 0 0;
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
        }
        .pr-feedback--ok {
          color: var(--spruce);
        }
        .pr-feedback--err {
          color: var(--flag);
        }
        .pr-feedback--footer {
          margin: 0 var(--space-1);
        }
        .pr-weeks-list {
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
        }
        .pr-week-row {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .pr-week-meta {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: var(--space-2);
          font-size: var(--text-xs);
        }
        .pr-week-label {
          font-weight: var(--font-medium);
          color: var(--color-text-primary);
        }
        .pr-week-stats {
          font-family: var(--font-mono);
          font-variant-numeric: tabular-nums;
          font-size: 11px;
          color: var(--color-text-secondary);
        }
        .pr-table-wrap {
          overflow-x: auto;
        }
        .pr-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        .pr-table th {
          padding: var(--space-2) var(--space-3);
          font-size: 11px;
          font-weight: var(--font-medium);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--color-text-muted);
          border-bottom: 1px solid var(--color-border);
          white-space: nowrap;
        }
        .pr-table th:first-child,
        .pr-table td:first-child {
          padding-left: 0;
        }
        .pr-table th:last-child,
        .pr-table td:last-child {
          padding-right: 0;
        }
        .pr-table td {
          padding: var(--space-3);
          font-size: var(--text-xs);
          border-bottom: 1px solid rgba(13, 34, 54, 0.06);
          white-space: nowrap;
        }
        .pr-table tbody tr:last-child td {
          border-bottom: none;
        }
        .pr-row--latest td {
          color: var(--color-text-primary);
        }
        .pr-row--latest .pr-cell-date {
          font-weight: var(--font-medium);
        }
        .pr-row--older td {
          color: var(--color-text-secondary);
        }
        .pr-cell-mono {
          font-family: var(--font-mono);
          font-variant-numeric: tabular-nums;
        }
        .pr-col-right {
          text-align: right;
        }
        .pr-delta--good {
          color: var(--spruce) !important;
          font-weight: var(--font-medium);
        }
        .pr-delta--slower {
          color: var(--flag) !important;
          font-weight: var(--font-medium);
        }
        .pr-delta--muted {
          color: var(--color-text-muted) !important;
        }
        .pr-footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-3);
          padding: var(--space-2) var(--space-1) 0;
        }
        .pr-footer-note {
          font-size: var(--text-xs);
          color: var(--color-text-muted);
        }
        .pr-footer-actions {
          display: flex;
          align-items: center;
          gap: var(--space-2);
        }
        @media (max-width: 520px) {
          .pr-card {
            padding: var(--space-4);
          }
        }
      `}</style>
    </div>
  );
}
