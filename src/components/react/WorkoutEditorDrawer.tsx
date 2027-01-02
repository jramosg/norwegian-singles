/**
 * WorkoutEditorDrawer: Slide-over drawer for editing an individual day's workout
 * with live weekly volume and Sub-T quality guardrails.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  Locale,
  SubTPaceColumn,
  TrainingPaces,
  Unit,
  WorkoutOverride,
  WorkoutSettings,
} from '../../types';
import { useTranslations } from '../../i18n/ui';
import {
  getSessionMinutes,
  SUB_T_PRESET_DEFAULT_RECOVERY_SEC,
  SUB_T_PRESET_DURATION_MIN,
  SUB_T_REP_DISTANCES_M,
  WORKOUT_BOUNDS,
  workoutOverrideToSession,
  type DaySession,
  type SubTSession,
  type WeeklyPlan,
} from '../../lib/training-plans';
import {
  computeWeeklyVolume,
  formatEstimatedDistance,
  formatVolumePercent,
  formatWeeklyDuration,
} from '../../lib/weekly-volume';
import {
  formatDistanceForUnit,
  splitWarmupCooldownSec,
} from '../../lib/workout-export';
import './WorkoutEditorDrawer.css';

export interface WorkoutEditorDrawerProps {
  locale: Locale;
  dayIndex: number;
  dayName: string;
  currentSession: DaySession;
  defaultSession: DaySession;
  weeklyPlan: WeeklyPlan;
  paces: TrainingPaces;
  unit: Unit;
  settings?: WorkoutSettings;
  isCustomized: boolean;
  onSave: (override: WorkoutOverride) => void;
  onResetDay: () => void;
  onClose: () => void;
}

function sessionToOverride(
  session: DaySession,
  paces: TrainingPaces,
): WorkoutOverride {
  if (session.kind === 'rest') {
    return { kind: 'rest' };
  }
  if (session.kind === 'easy') {
    return { kind: 'easy', durationMin: session.durationMin };
  }
  if (session.kind === 'double') {
    return {
      kind: 'double',
      morningMin: session.morning.durationMin,
      afternoonMin: session.afternoon.durationMin,
    };
  }
  const s: SubTSession =
    session.kind === 'doubleSubT' ? session.morning : session;
  const isDistance = s.repDistanceM !== undefined && s.repDistanceM > 0;
  let warmupMin = s.warmupMin;
  let cooldownMin = s.cooldownMin;
  if (warmupMin === undefined || cooldownMin === undefined) {
    const repPace = paces[s.paceColumn];
    const workSec = isDistance
      ? ((s.reps * s.repDistanceM!) / 1000) * repPace
      : s.reps * s.repDurationMin * 60;
    const totalRecoverySec = Math.max(0, s.reps - 1) * s.recoverySeconds;
    const split = splitWarmupCooldownSec(
      s.totalDurationMin,
      workSec,
      totalRecoverySec,
    );
    warmupMin = warmupMin ?? Math.round(split.warmupSec / 60);
    cooldownMin = cooldownMin ?? Math.round(split.cooldownSec / 60);
  }
  return {
    kind: 'subT',
    paceColumn: s.paceColumn,
    reps: s.reps,
    repDurationMin: s.repDurationMin,
    ...(isDistance ? { repDistanceM: s.repDistanceM } : {}),
    recoverySeconds: s.recoverySeconds,
    warmupMin,
    cooldownMin,
  };
}

function formatRecovery(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function overridesEqual(a: WorkoutOverride, b: WorkoutOverride): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'rest' && b.kind === 'rest') return true;
  if (a.kind === 'easy' && b.kind === 'easy') {
    return a.durationMin === b.durationMin;
  }
  if (a.kind === 'double' && b.kind === 'double') {
    return a.morningMin === b.morningMin && a.afternoonMin === b.afternoonMin;
  }
  if (a.kind === 'subT' && b.kind === 'subT') {
    return (
      a.paceColumn === b.paceColumn &&
      a.reps === b.reps &&
      a.repDurationMin === b.repDurationMin &&
      a.repDistanceM === b.repDistanceM &&
      a.recoverySeconds === b.recoverySeconds &&
      a.warmupMin === b.warmupMin &&
      a.cooldownMin === b.cooldownMin
    );
  }
  return false;
}

export default function WorkoutEditorDrawer({
  locale,
  dayIndex,
  dayName,
  currentSession,
  defaultSession,
  weeklyPlan,
  paces,
  unit,
  settings,
  isCustomized,
  onSave,
  onResetDay,
  onClose,
}: WorkoutEditorDrawerProps) {
  const t = useTranslations(locale);
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const defaultOverride = useMemo(
    () => sessionToOverride(defaultSession, paces),
    [defaultSession, paces],
  );
  const [draft, setDraft] = useState<WorkoutOverride>(() =>
    sessionToOverride(currentSession, paces),
  );

  // Sync draft when switching to a different day while drawer is open
  useEffect(() => {
    setDraft(sessionToOverride(currentSession, paces));
  }, [dayIndex, currentSession, paces]);

  // Focus close button on mount and handle Escape key
  useEffect(() => {
    closeBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const previewSession = useMemo(
    () => workoutOverrideToSession(draft, paces),
    [draft, paces],
  );
  const previewSessionMinutes = getSessionMinutes(previewSession);

  const previewWeekly = useMemo<WeeklyPlan>(() => {
    const nextDays = [...weeklyPlan.days] as WeeklyPlan['days'];
    nextDays[dayIndex] = previewSession;
    const totalMin = nextDays.reduce((s, d) => s + getSessionMinutes(d), 0);
    return {
      ...weeklyPlan,
      hours: totalMin / 60,
      days: nextDays,
    };
  }, [weeklyPlan, dayIndex, previewSession]);

  const previewSummary = useMemo(
    () => computeWeeklyVolume(previewWeekly, paces, settings),
    [previewWeekly, paces, settings],
  );
  const previewSubTPct = Number(previewSummary.subTPercent.toFixed(1));
  const isAboveTarget = previewSubTPct > 25;
  const isBelowTarget = previewSubTPct < 20;
  const isInTarget = !isAboveTarget && !isBelowTarget;

  const subtitle =
    draft.kind === 'subT'
      ? t('editor.subtitleSubT')
      : draft.kind === 'easy'
        ? t('editor.subtitleEasy')
        : draft.kind === 'double'
          ? t('editor.subtitleDouble')
          : t('editor.subtitleRest');

  const matchesDefault = overridesEqual(draft, defaultOverride);
  const showDoubleOption =
    defaultSession.kind === 'double' || draft.kind === 'double';

  const handlePresetChange = (nextPreset: SubTPaceColumn) => {
    if (draft.kind !== 'subT' || draft.paceColumn === nextPreset) return;
    const isDistance =
      draft.repDistanceM !== undefined && draft.repDistanceM > 0;
    const nextRepDurationMin = SUB_T_PRESET_DURATION_MIN[nextPreset];
    const nextRecovery = SUB_T_PRESET_DEFAULT_RECOVERY_SEC[nextPreset];

    if (isDistance) {
      const nextDistM = SUB_T_REP_DISTANCES_M[nextPreset];
      const currentWorkMin =
        ((draft.reps * draft.repDistanceM!) / 1000) *
        (paces[draft.paceColumn] / 60);
      const nextRepMin = (nextDistM / 1000) * (paces[nextPreset] / 60);
      const estimatedReps =
        nextRepMin > 0 ? Math.round(currentWorkMin / nextRepMin) : draft.reps;
      const clampedReps = Math.min(
        WORKOUT_BOUNDS.repsMax,
        Math.max(WORKOUT_BOUNDS.repsMin, estimatedReps),
      );
      setDraft({
        ...draft,
        paceColumn: nextPreset,
        reps: clampedReps,
        repDurationMin: nextRepDurationMin,
        repDistanceM: nextDistM,
        recoverySeconds: nextRecovery,
      });
    } else {
      const currentWorkMin = draft.reps * draft.repDurationMin;
      const estimatedReps = Math.round(currentWorkMin / nextRepDurationMin);
      const clampedReps = Math.min(
        WORKOUT_BOUNDS.repsMax,
        Math.max(WORKOUT_BOUNDS.repsMin, estimatedReps),
      );
      setDraft({
        ...draft,
        paceColumn: nextPreset,
        reps: clampedReps,
        repDurationMin: nextRepDurationMin,
        recoverySeconds: nextRecovery,
      });
    }
  };

  const handleSessionTypeChange = (nextKind: 'easy' | 'double' | 'rest') => {
    if (draft.kind === nextKind) return;
    if (nextKind === 'rest') {
      setDraft({ kind: 'rest' });
      return;
    }
    if (nextKind === 'easy') {
      const fallbackMin =
        defaultSession.kind === 'easy'
          ? defaultSession.durationMin
          : draft.kind === 'double'
            ? Math.min(
                WORKOUT_BOUNDS.easyMax,
                Math.max(
                  WORKOUT_BOUNDS.easyMin,
                  Math.round((draft.morningMin + draft.afternoonMin) / 5) * 5,
                ),
              )
            : 45;
      setDraft({ kind: 'easy', durationMin: fallbackMin });
      return;
    }
    // double
    const fallbackMorning =
      defaultSession.kind === 'double'
        ? defaultSession.morning.durationMin
        : draft.kind === 'easy'
          ? Math.max(
              WORKOUT_BOUNDS.easyMin,
              Math.round(draft.durationMin / 5) * 5,
            )
          : 45;
    const fallbackAfternoon =
      defaultSession.kind === 'double'
        ? defaultSession.afternoon.durationMin
        : 30;
    setDraft({
      kind: 'double',
      morningMin: fallbackMorning,
      afternoonMin: fallbackAfternoon,
    });
  };

  const handleSave = () => {
    if (matchesDefault) {
      onResetDay();
    } else {
      onSave(draft);
    }
  };

  // Progress bar segments (matching the approved mockup visual)
  const clampedBarPct = Math.min(100, Math.max(0, previewSubTPct));
  const amberWidth = isInTarget ? Math.min(clampedBarPct, 16) : clampedBarPct;
  const greenWidth = isInTarget ? Math.max(0, clampedBarPct - amberWidth) : 0;

  return (
    <>
      <div className="wed-backdrop" aria-hidden="true" onClick={onClose} />
      <aside
        className="wed-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="wed-header">
          <div>
            <h2 id={titleId} className="wed-title">
              {t('editor.title').replace('{day}', dayName)}
            </h2>
            <p className="wed-subtitle">{subtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="wed-close-btn"
            aria-label={t('editor.closeAria')}
            onClick={onClose}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="wed-body">
          {draft.kind === 'subT' ? (
            <>
              <div className="wed-section">
                <span className="wed-section-label">
                  {t('editor.presetLabel')}
                </span>
                <div
                  className="wed-preset-grid"
                  role="group"
                  aria-label={t('editor.presetLabel')}
                >
                  {(
                    [
                      {
                        col: 'rep3min' as const,
                        timeLabel: t('editor.presetShort'),
                        distLabel: t('editor.presetShortDist').replace(
                          '{dist}',
                          formatDistanceForUnit(
                            SUB_T_REP_DISTANCES_M.rep3min,
                            unit,
                          ),
                        ),
                      },
                      {
                        col: 'rep6min' as const,
                        timeLabel: t('editor.presetMedium'),
                        distLabel: t('editor.presetMediumDist').replace(
                          '{dist}',
                          formatDistanceForUnit(
                            SUB_T_REP_DISTANCES_M.rep6min,
                            unit,
                          ),
                        ),
                      },
                      {
                        col: 'rep10min' as const,
                        timeLabel: t('editor.presetLong'),
                        distLabel: t('editor.presetLongDist').replace(
                          '{dist}',
                          formatDistanceForUnit(
                            SUB_T_REP_DISTANCES_M.rep10min,
                            unit,
                          ),
                        ),
                      },
                    ] as const
                  ).map((opt) => {
                    const isDist =
                      draft.repDistanceM !== undefined &&
                      draft.repDistanceM > 0;
                    const active = draft.paceColumn === opt.col;
                    return (
                      <button
                        key={opt.col}
                        type="button"
                        aria-pressed={active}
                        className={`wed-preset-btn ${active ? 'is-active' : ''}`}
                        onClick={() => handlePresetChange(opt.col)}
                      >
                        {isDist ? opt.distLabel : opt.timeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="wed-steppers">
                <StepperRow
                  label={t('editor.reps')}
                  valueDisplay={String(draft.reps)}
                  canDecrease={draft.reps > WORKOUT_BOUNDS.repsMin}
                  canIncrease={draft.reps < WORKOUT_BOUNDS.repsMax}
                  decreaseAria={t('editor.decreaseAria').replace(
                    '{field}',
                    t('editor.reps'),
                  )}
                  increaseAria={t('editor.increaseAria').replace(
                    '{field}',
                    t('editor.reps'),
                  )}
                  onDecrease={() =>
                    setDraft({
                      ...draft,
                      reps: Math.max(WORKOUT_BOUNDS.repsMin, draft.reps - 1),
                    })
                  }
                  onIncrease={() =>
                    setDraft({
                      ...draft,
                      reps: Math.min(WORKOUT_BOUNDS.repsMax, draft.reps + 1),
                    })
                  }
                />
                <StepperRow
                  label={t('editor.recovery')}
                  valueDisplay={formatRecovery(draft.recoverySeconds)}
                  canDecrease={
                    draft.recoverySeconds > WORKOUT_BOUNDS.recoveryMin
                  }
                  canIncrease={
                    draft.recoverySeconds < WORKOUT_BOUNDS.recoveryMax
                  }
                  decreaseAria={t('editor.decreaseAria').replace(
                    '{field}',
                    t('editor.recovery'),
                  )}
                  increaseAria={t('editor.increaseAria').replace(
                    '{field}',
                    t('editor.recovery'),
                  )}
                  onDecrease={() =>
                    setDraft({
                      ...draft,
                      recoverySeconds: Math.max(
                        WORKOUT_BOUNDS.recoveryMin,
                        draft.recoverySeconds - 15,
                      ),
                    })
                  }
                  onIncrease={() =>
                    setDraft({
                      ...draft,
                      recoverySeconds: Math.min(
                        WORKOUT_BOUNDS.recoveryMax,
                        draft.recoverySeconds + 15,
                      ),
                    })
                  }
                />
                <StepperRow
                  label={t('editor.warmup')}
                  valueDisplay={`${draft.warmupMin} min`}
                  canDecrease={draft.warmupMin > WORKOUT_BOUNDS.warmupMin}
                  canIncrease={draft.warmupMin < WORKOUT_BOUNDS.warmupMax}
                  decreaseAria={t('editor.decreaseAria').replace(
                    '{field}',
                    t('editor.warmup'),
                  )}
                  increaseAria={t('editor.increaseAria').replace(
                    '{field}',
                    t('editor.warmup'),
                  )}
                  onDecrease={() =>
                    setDraft({
                      ...draft,
                      warmupMin: Math.max(
                        WORKOUT_BOUNDS.warmupMin,
                        draft.warmupMin - 1,
                      ),
                    })
                  }
                  onIncrease={() =>
                    setDraft({
                      ...draft,
                      warmupMin: Math.min(
                        WORKOUT_BOUNDS.warmupMax,
                        draft.warmupMin + 1,
                      ),
                    })
                  }
                />
                <StepperRow
                  label={t('editor.cooldown')}
                  valueDisplay={`${draft.cooldownMin} min`}
                  canDecrease={draft.cooldownMin > WORKOUT_BOUNDS.cooldownMin}
                  canIncrease={draft.cooldownMin < WORKOUT_BOUNDS.cooldownMax}
                  decreaseAria={t('editor.decreaseAria').replace(
                    '{field}',
                    t('editor.cooldown'),
                  )}
                  increaseAria={t('editor.increaseAria').replace(
                    '{field}',
                    t('editor.cooldown'),
                  )}
                  onDecrease={() =>
                    setDraft({
                      ...draft,
                      cooldownMin: Math.max(
                        WORKOUT_BOUNDS.cooldownMin,
                        draft.cooldownMin - 1,
                      ),
                    })
                  }
                  onIncrease={() =>
                    setDraft({
                      ...draft,
                      cooldownMin: Math.min(
                        WORKOUT_BOUNDS.cooldownMax,
                        draft.cooldownMin + 1,
                      ),
                    })
                  }
                />
              </div>
            </>
          ) : (
            <>
              <div className="wed-section">
                <span className="wed-section-label">
                  {t('editor.sessionType')}
                </span>
                <div
                  className={`wed-preset-grid ${showDoubleOption ? '' : 'wed-preset-grid--two'}`}
                  role="group"
                  aria-label={t('editor.sessionType')}
                >
                  <button
                    type="button"
                    aria-pressed={draft.kind === 'easy'}
                    className={`wed-preset-btn ${draft.kind === 'easy' ? 'is-active' : ''}`}
                    onClick={() => handleSessionTypeChange('easy')}
                  >
                    {t('editor.typeEasy')}
                  </button>
                  {showDoubleOption && (
                    <button
                      type="button"
                      aria-pressed={draft.kind === 'double'}
                      className={`wed-preset-btn ${draft.kind === 'double' ? 'is-active' : ''}`}
                      onClick={() => handleSessionTypeChange('double')}
                    >
                      {t('editor.typeDouble')}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-pressed={draft.kind === 'rest'}
                    className={`wed-preset-btn ${draft.kind === 'rest' ? 'is-active' : ''}`}
                    onClick={() => handleSessionTypeChange('rest')}
                  >
                    {t('editor.typeRest')}
                  </button>
                </div>
              </div>

              {draft.kind === 'easy' && (
                <div className="wed-steppers">
                  <StepperRow
                    label={t('editor.duration')}
                    valueDisplay={`${draft.durationMin} min`}
                    canDecrease={draft.durationMin > WORKOUT_BOUNDS.easyMin}
                    canIncrease={draft.durationMin < WORKOUT_BOUNDS.easyMax}
                    decreaseAria={t('editor.decreaseAria').replace(
                      '{field}',
                      t('editor.duration'),
                    )}
                    increaseAria={t('editor.increaseAria').replace(
                      '{field}',
                      t('editor.duration'),
                    )}
                    onDecrease={() =>
                      setDraft({
                        kind: 'easy',
                        durationMin: Math.max(
                          WORKOUT_BOUNDS.easyMin,
                          draft.durationMin - 5,
                        ),
                      })
                    }
                    onIncrease={() =>
                      setDraft({
                        kind: 'easy',
                        durationMin: Math.min(
                          WORKOUT_BOUNDS.easyMax,
                          draft.durationMin + 5,
                        ),
                      })
                    }
                  />
                </div>
              )}

              {draft.kind === 'double' && (
                <div className="wed-steppers">
                  <StepperRow
                    label={t('editor.morningDuration')}
                    valueDisplay={`${draft.morningMin} min`}
                    canDecrease={draft.morningMin > WORKOUT_BOUNDS.easyMin}
                    canIncrease={draft.morningMin < WORKOUT_BOUNDS.easyMax}
                    decreaseAria={t('editor.decreaseAria').replace(
                      '{field}',
                      t('editor.morningDuration'),
                    )}
                    increaseAria={t('editor.increaseAria').replace(
                      '{field}',
                      t('editor.morningDuration'),
                    )}
                    onDecrease={() =>
                      setDraft({
                        ...draft,
                        morningMin: Math.max(
                          WORKOUT_BOUNDS.easyMin,
                          draft.morningMin - 5,
                        ),
                      })
                    }
                    onIncrease={() =>
                      setDraft({
                        ...draft,
                        morningMin: Math.min(
                          WORKOUT_BOUNDS.easyMax,
                          draft.morningMin + 5,
                        ),
                      })
                    }
                  />
                  <StepperRow
                    label={t('editor.afternoonDuration')}
                    valueDisplay={`${draft.afternoonMin} min`}
                    canDecrease={draft.afternoonMin > WORKOUT_BOUNDS.easyMin}
                    canIncrease={draft.afternoonMin < WORKOUT_BOUNDS.easyMax}
                    decreaseAria={t('editor.decreaseAria').replace(
                      '{field}',
                      t('editor.afternoonDuration'),
                    )}
                    increaseAria={t('editor.increaseAria').replace(
                      '{field}',
                      t('editor.afternoonDuration'),
                    )}
                    onDecrease={() =>
                      setDraft({
                        ...draft,
                        afternoonMin: Math.max(
                          WORKOUT_BOUNDS.easyMin,
                          draft.afternoonMin - 5,
                        ),
                      })
                    }
                    onIncrease={() =>
                      setDraft({
                        ...draft,
                        afternoonMin: Math.min(
                          WORKOUT_BOUNDS.easyMax,
                          draft.afternoonMin + 5,
                        ),
                      })
                    }
                  />
                </div>
              )}

              {draft.kind === 'rest' && (
                <p className="wed-rest-notice">{t('editor.restNotice')}</p>
              )}
            </>
          )}

          {/* Live impact summary box */}
          <div className="wed-impact" aria-live="polite">
            <div className="wed-impact-row">
              <span className="wed-impact-label">
                {t('editor.sessionTotal')}
              </span>
              <span className="wed-impact-val">
                {previewSessionMinutes} min
              </span>
            </div>
            <div className="wed-impact-row">
              <span className="wed-impact-label">{t('editor.weeklyTime')}</span>
              <span className="wed-impact-val">
                {formatWeeklyDuration(previewSummary.totalMinutes)}
              </span>
            </div>
            <div className="wed-impact-row">
              <span className="wed-impact-label">
                {t('editor.estDistance')}
              </span>
              <span className="wed-impact-val">
                {formatEstimatedDistance(
                  previewSummary.distanceKm,
                  unit,
                  locale,
                )}
              </span>
            </div>
            <div className="wed-impact-quality">
              <div className="wed-impact-row">
                <span className="wed-impact-label">
                  {t('editor.subTQuality')}
                </span>
                <span className="wed-impact-val">
                  {formatVolumePercent(previewSubTPct, locale)}%{' '}
                  <span className="wed-impact-target">
                    {t('editor.targetBand')}
                  </span>
                </span>
              </div>
              <div className="wed-impact-bar" aria-hidden="true">
                {amberWidth > 0 && (
                  <div
                    className={`wed-impact-bar-amber ${isAboveTarget ? 'is-over' : ''}`}
                    style={{ width: `${amberWidth}%` }}
                  />
                )}
                {greenWidth > 0 && (
                  <div
                    className="wed-impact-bar-green"
                    style={{ width: `${greenWidth}%` }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Non-blocking NSM guardrail notice when Sub-T share is outside 20–25% */}
          {(isAboveTarget || isBelowTarget) && (
            <div className="wed-guardrail" role="status">
              <svg
                className="wed-guardrail-icon"
                width="16"
                height="16"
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
              <div className="wed-guardrail-text">
                <strong className="wed-guardrail-title">
                  {isAboveTarget
                    ? t('editor.guardrailHighTitle')
                    : t('editor.guardrailLowTitle')}
                </strong>
                <span className="wed-guardrail-body">
                  {(isAboveTarget
                    ? t('editor.guardrailHighBody')
                    : t('editor.guardrailLowBody')
                  ).replace(
                    '{percent}',
                    formatVolumePercent(previewSubTPct, locale),
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="wed-footer">
          <button
            type="button"
            className="wed-reset-btn"
            disabled={!isCustomized && matchesDefault}
            onClick={onResetDay}
          >
            {t('editor.resetDay')}
          </button>
          <button type="button" className="wed-save-btn" onClick={handleSave}>
            {t('editor.saveWorkout')}
          </button>
        </div>
      </aside>
    </>
  );
}

function StepperRow({
  label,
  valueDisplay,
  canDecrease,
  canIncrease,
  decreaseAria,
  increaseAria,
  onDecrease,
  onIncrease,
}: {
  label: string;
  valueDisplay: string;
  canDecrease: boolean;
  canIncrease: boolean;
  decreaseAria: string;
  increaseAria: string;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <div className="wed-stepper-row">
      <span className="wed-stepper-label">{label}</span>
      <div className="wed-stepper">
        <button
          type="button"
          className="wed-stepper-btn"
          aria-label={decreaseAria}
          disabled={!canDecrease}
          onClick={onDecrease}
        >
          −
        </button>
        <span className="wed-stepper-val">{valueDisplay}</span>
        <button
          type="button"
          className="wed-stepper-btn"
          aria-label={increaseAria}
          disabled={!canIncrease}
          onClick={onIncrease}
        >
          +
        </button>
      </div>
    </div>
  );
}
