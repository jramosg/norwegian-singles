import React, { useState } from 'react';
import type {
  DisplayMode,
  Locale,
  SubTPaceColumn,
  SubTSessionOverride,
  TrainingPaces,
  Unit,
} from '../../types';
import { sessionOverrideText } from '../../i18n/session-overrides';
import {
  formatPaceRange,
  formatSpeedRange,
  getTrainingPaceRanges,
} from '../../lib/paces';
import type { SubTSession } from '../../lib/training-plans';
import {
  MAX_EASY_OVERRIDE_MIN,
  MAX_RECOVERY_SEC,
  MAX_SUBT_REP_DISTANCE_M,
  MAX_SUBT_REP_MIN,
  MAX_SUBT_REPS,
  MIN_EASY_OVERRIDE_MIN,
  MIN_RECOVERY_SEC,
  MIN_SUBT_REP_DISTANCE_M,
  MIN_SUBT_REP_MIN,
  MIN_SUBT_REPS,
  SUB_T_PRESETS,
  subTPresetToOverride,
  type EasyBalance4to1Plan,
  type EasySlotAllocation,
  type SubTPreset,
} from '../../lib/weekly-overrides';
import { formatDistanceForUnit } from '../../lib/distance-format';
import { formatVolumePercent } from '../../lib/weekly-volume';
import './SessionInlineEditor.css';

export function EasyInlineStepper({
  locale,
  labelPrefix,
  durationMin,
  baseDurationMin,
  forceEdited,
  resetLabel,
  onChange,
  onReset,
}: {
  locale: Locale;
  labelPrefix?: string;
  durationMin: number;
  baseDurationMin: number;
  forceEdited?: boolean;
  resetLabel?: string;
  onChange: (nextMinutes: number) => void;
  onReset: () => void;
}) {
  const c = sessionOverrideText[locale];
  const isEdited = forceEdited || durationMin !== baseDurationMin;
  const clamp = (n: number) =>
    Math.min(
      MAX_EASY_OVERRIDE_MIN,
      Math.max(MIN_EASY_OVERRIDE_MIN, Math.round(n)),
    );

  return (
    <div className={`sie-easy-row ${isEdited ? 'is-edited' : ''}`}>
      {labelPrefix && <span className="sie-slot-prefix">{labelPrefix}</span>}
      <div
        className="sie-stepper"
        role="group"
        aria-label={
          labelPrefix
            ? `${labelPrefix} ${c.easyDurationAria}`
            : c.easyDurationAria
        }
      >
        <button
          type="button"
          className="sie-step-btn"
          aria-label={`-1 ${c.durationMinShort}`}
          disabled={durationMin <= MIN_EASY_OVERRIDE_MIN}
          onClick={() => onChange(clamp(durationMin - 1))}
        >
          −
        </button>
        <input
          type="number"
          className="sie-num-input"
          inputMode="numeric"
          aria-label={
            labelPrefix
              ? `${labelPrefix} ${c.easyDurationAria}`
              : c.easyDurationAria
          }
          min={MIN_EASY_OVERRIDE_MIN}
          max={MAX_EASY_OVERRIDE_MIN}
          step={1}
          value={durationMin}
          onChange={(e) => {
            const v = e.currentTarget.valueAsNumber;
            if (
              Number.isFinite(v) &&
              v >= MIN_EASY_OVERRIDE_MIN &&
              v <= MAX_EASY_OVERRIDE_MIN
            ) {
              onChange(Math.round(v));
            }
          }}
        />
        <span className="sie-unit">{c.durationMinShort}</span>
        <button
          type="button"
          className="sie-step-btn"
          aria-label={`+1 ${c.durationMinShort}`}
          disabled={durationMin >= MAX_EASY_OVERRIDE_MIN}
          onClick={() => onChange(clamp(durationMin + 1))}
        >
          +
        </button>
      </div>
      {isEdited && (
        <span className="sie-edited-meta">
          {durationMin !== baseDurationMin && (
            <span className="sie-was">
              {c.wasMinutes.replace('{minutes}', String(baseDurationMin))}
            </span>
          )}
          <button type="button" className="sie-inline-reset" onClick={onReset}>
            {resetLabel ?? c.resetSession}
          </button>
        </span>
      )}
    </div>
  );
}

export function SubTInlineEditor({
  locale,
  session,
  baseSession,
  paces,
  unit,
  displayMode,
  isEdited,
  presets = SUB_T_PRESETS,
  onApply,
  onReset,
  onOpenBuilder,
  onClose,
}: {
  locale: Locale;
  session: SubTSession;
  baseSession: SubTSession;
  paces: TrainingPaces;
  unit: Unit;
  displayMode: DisplayMode;
  isEdited: boolean;
  presets?: readonly SubTPreset[];
  onApply: (override: SubTSessionOverride) => void;
  onReset: () => void;
  onOpenBuilder?: () => void;
  onClose: () => void;
}) {
  const c = sessionOverrideText[locale];
  const [showTemplates, setShowTemplates] = useState(false);
  const isDistance =
    session.repDistanceM !== undefined && session.repDistanceM > 0;
  const ranges = getTrainingPaceRanges(paces);

  const commit = (patch: Partial<SubTSessionOverride>) => {
    const next: SubTSessionOverride = isDistance
      ? {
          kind: 'subT',
          reps: patch.reps ?? session.reps,
          repDistanceM: patch.repDistanceM ?? session.repDistanceM!,
          paceColumn: patch.paceColumn ?? session.paceColumn,
          recoverySeconds: patch.recoverySeconds ?? session.recoverySeconds,
        }
      : {
          kind: 'subT',
          reps: patch.reps ?? session.reps,
          repDurationMin: patch.repDurationMin ?? session.repDurationMin,
          paceColumn: patch.paceColumn ?? session.paceColumn,
          recoverySeconds: patch.recoverySeconds ?? session.recoverySeconds,
        };
    onApply(next);
  };

  const templatesForMode = presets.filter((t) =>
    isDistance ? t.mode === 'distance' : t.mode === 'time',
  );
  const groups: Array<{
    key: 'subTShort' | 'subTMedium' | 'subTLong';
    label: string;
  }> = [
    { key: 'subTShort', label: c.familyShort },
    { key: 'subTMedium', label: c.familyMedium },
    { key: 'subTLong', label: c.familyLong },
  ];

  const formatRange = (col: SubTPaceColumn) =>
    displayMode === 'treadmill'
      ? `${formatSpeedRange(ranges[col], unit)} ${unit === 'km' ? 'km/h' : 'mph'}`
      : `${formatPaceRange(ranges[col], unit)}/${unit === 'km' ? 'km' : 'mi'}`;

  return (
    <div className="sie-subt-panel" role="region" aria-label={c.subTEditorAria}>
      <div className="sie-subt-fields">
        <label className="sie-field">
          <span>{c.repsLabel}</span>
          <div className="sie-stepper">
            <button
              type="button"
              className="sie-step-btn"
              aria-label={`-1 ${c.repsLabel}`}
              disabled={session.reps <= MIN_SUBT_REPS}
              onClick={() =>
                commit({ reps: Math.max(MIN_SUBT_REPS, session.reps - 1) })
              }
            >
              −
            </button>
            <input
              type="number"
              className="sie-num-input sie-num-input--sm"
              inputMode="numeric"
              min={MIN_SUBT_REPS}
              max={MAX_SUBT_REPS}
              value={session.reps}
              onChange={(e) => {
                const v = e.currentTarget.valueAsNumber;
                if (
                  Number.isInteger(v) &&
                  v >= MIN_SUBT_REPS &&
                  v <= MAX_SUBT_REPS
                ) {
                  commit({ reps: v });
                }
              }}
            />
            <button
              type="button"
              className="sie-step-btn"
              aria-label={`+1 ${c.repsLabel}`}
              disabled={session.reps >= MAX_SUBT_REPS}
              onClick={() =>
                commit({ reps: Math.min(MAX_SUBT_REPS, session.reps + 1) })
              }
            >
              +
            </button>
          </div>
        </label>

        {isDistance ? (
          <label className="sie-field">
            <span>{c.repDistanceLabel}</span>
            <div className="sie-stepper">
              <button
                type="button"
                className="sie-step-btn"
                aria-label="-100 m"
                disabled={
                  (session.repDistanceM ?? 1000) <= MIN_SUBT_REP_DISTANCE_M
                }
                onClick={() =>
                  commit({
                    repDistanceM: Math.max(
                      MIN_SUBT_REP_DISTANCE_M,
                      (session.repDistanceM ?? 1000) - 100,
                    ),
                  })
                }
              >
                −
              </button>
              <input
                type="number"
                className="sie-num-input sie-num-input--md"
                inputMode="numeric"
                min={MIN_SUBT_REP_DISTANCE_M}
                max={MAX_SUBT_REP_DISTANCE_M}
                step={100}
                value={session.repDistanceM}
                onChange={(e) => {
                  const v = e.currentTarget.valueAsNumber;
                  if (
                    Number.isInteger(v) &&
                    v >= MIN_SUBT_REP_DISTANCE_M &&
                    v <= MAX_SUBT_REP_DISTANCE_M
                  ) {
                    commit({ repDistanceM: v });
                  }
                }}
              />
              <button
                type="button"
                className="sie-step-btn"
                aria-label="+100 m"
                disabled={
                  (session.repDistanceM ?? 1000) >= MAX_SUBT_REP_DISTANCE_M
                }
                onClick={() =>
                  commit({
                    repDistanceM: Math.min(
                      MAX_SUBT_REP_DISTANCE_M,
                      (session.repDistanceM ?? 1000) + 100,
                    ),
                  })
                }
              >
                +
              </button>
            </div>
          </label>
        ) : (
          <label className="sie-field">
            <span>{c.repDurationLabel}</span>
            <div className="sie-stepper">
              <button
                type="button"
                className="sie-step-btn"
                aria-label={`-1 ${c.durationMinShort}`}
                disabled={session.repDurationMin <= MIN_SUBT_REP_MIN}
                onClick={() =>
                  commit({
                    repDurationMin: Math.max(
                      MIN_SUBT_REP_MIN,
                      session.repDurationMin - 1,
                    ),
                  })
                }
              >
                −
              </button>
              <input
                type="number"
                className="sie-num-input sie-num-input--sm"
                inputMode="numeric"
                min={MIN_SUBT_REP_MIN}
                max={MAX_SUBT_REP_MIN}
                value={session.repDurationMin}
                onChange={(e) => {
                  const v = e.currentTarget.valueAsNumber;
                  if (
                    Number.isInteger(v) &&
                    v >= MIN_SUBT_REP_MIN &&
                    v <= MAX_SUBT_REP_MIN
                  ) {
                    commit({ repDurationMin: v });
                  }
                }}
              />
              <button
                type="button"
                className="sie-step-btn"
                aria-label={`+1 ${c.durationMinShort}`}
                disabled={session.repDurationMin >= MAX_SUBT_REP_MIN}
                onClick={() =>
                  commit({
                    repDurationMin: Math.min(
                      MAX_SUBT_REP_MIN,
                      session.repDurationMin + 1,
                    ),
                  })
                }
              >
                +
              </button>
            </div>
          </label>
        )}

        <label className="sie-field">
          <span>{c.recoveryLabel}</span>
          <div className="sie-stepper">
            <button
              type="button"
              className="sie-step-btn"
              aria-label={`-15 ${c.recoverySecShort}`}
              disabled={session.recoverySeconds <= MIN_RECOVERY_SEC}
              onClick={() =>
                commit({
                  recoverySeconds: Math.max(
                    MIN_RECOVERY_SEC,
                    session.recoverySeconds - 15,
                  ),
                })
              }
            >
              −
            </button>
            <input
              type="number"
              className="sie-num-input sie-num-input--sm"
              inputMode="numeric"
              min={MIN_RECOVERY_SEC}
              max={MAX_RECOVERY_SEC}
              step={15}
              value={session.recoverySeconds}
              onChange={(e) => {
                const v = e.currentTarget.valueAsNumber;
                if (
                  Number.isInteger(v) &&
                  v >= MIN_RECOVERY_SEC &&
                  v <= MAX_RECOVERY_SEC
                ) {
                  commit({ recoverySeconds: v });
                }
              }}
            />
            <button
              type="button"
              className="sie-step-btn"
              aria-label={`+15 ${c.recoverySecShort}`}
              disabled={session.recoverySeconds >= MAX_RECOVERY_SEC}
              onClick={() =>
                commit({
                  recoverySeconds: Math.min(
                    MAX_RECOVERY_SEC,
                    session.recoverySeconds + 15,
                  ),
                })
              }
            >
              +
            </button>
          </div>
        </label>

        <label className="sie-field sie-field--pace">
          <span>{c.paceFamilyLabel}</span>
          <select
            className="sie-select"
            value={session.paceColumn}
            onChange={(e) =>
              commit({ paceColumn: e.target.value as SubTPaceColumn })
            }
          >
            <option value="rep3min">
              {c.familyShort} · {formatRange('rep3min')}
            </option>
            <option value="rep6min">
              {c.familyMedium} · {formatRange('rep6min')}
            </option>
            <option value="rep10min">
              {c.familyLong} · {formatRange('rep10min')}
            </option>
          </select>
        </label>
      </div>

      <div className="sie-subt-actions">
        <button
          type="button"
          className={`sie-chip-btn ${showTemplates ? 'is-active' : ''}`}
          aria-expanded={showTemplates}
          onClick={() => setShowTemplates((v) => !v)}
        >
          {c.templatesBtn}
        </button>
        {onOpenBuilder && (
          <button
            type="button"
            className="sie-chip-btn"
            onClick={onOpenBuilder}
          >
            {c.fullBuilderBtn}
          </button>
        )}
        {isEdited && (
          <button
            type="button"
            className="sie-chip-btn sie-chip-btn--reset"
            onClick={onReset}
          >
            {c.resetSession} ({baseSession.reps}×
            {baseSession.repDistanceM
              ? formatDistanceForUnit(baseSession.repDistanceM, unit, true)
              : `${baseSession.repDurationMin}${c.durationMinShort}`}
            )
          </button>
        )}
        <button
          type="button"
          className="sie-chip-btn sie-chip-btn--done"
          onClick={onClose}
        >
          {c.doneEditing}
        </button>
      </div>

      {showTemplates && (
        <div className="sie-template-picker">
          {groups.map((group) => {
            const items = templatesForMode.filter(
              (t) => t.category === group.key,
            );
            if (items.length === 0) return null;
            return (
              <div className="sie-template-group" key={group.key}>
                <div className="sie-template-group-label">
                  {group.label} · {formatRange(items[0].paceColumn)}
                </div>
                <div className="sie-template-pills">
                  {items.map((tpl) => {
                    const active =
                      session.reps === tpl.reps &&
                      session.paceColumn === tpl.paceColumn &&
                      (tpl.mode === 'distance'
                        ? session.repDistanceM === tpl.repDistanceM
                        : session.repDurationMin === tpl.repDurationMin);
                    const workLabel =
                      tpl.mode === 'distance'
                        ? `${tpl.reps} × ${formatDistanceForUnit(tpl.repDistanceM!, unit)}`
                        : `${tpl.reps} × ${tpl.repDurationMin} ${c.durationMinShort}`;
                    const totalWorkMin =
                      tpl.mode === 'distance'
                        ? Math.round(
                            ((tpl.reps * tpl.repDistanceM!) / 1000) *
                              (paces[tpl.paceColumn] / 60),
                          )
                        : tpl.reps * tpl.repDurationMin!;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        aria-pressed={active}
                        className={`sie-template-pill ${active ? 'is-active' : ''}`}
                        onClick={() => {
                          onApply(subTPresetToOverride(tpl));
                          setShowTemplates(false);
                        }}
                      >
                        <strong>{workLabel}</strong>
                        <span>
                          {totalWorkMin} {c.durationMinShort}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function EasyBalance4to1Banner({
  locale,
  balance,
  projectedSubTPct,
  formatSlotLabel,
  onApplyAllocations,
  onDismiss,
}: {
  locale: Locale;
  balance: EasyBalance4to1Plan;
  projectedSubTPct: number;
  formatSlotLabel: (alloc: EasySlotAllocation) => string;
  onApplyAllocations: (allocations: EasySlotAllocation[]) => void;
  onDismiss: () => void;
}) {
  const c = sessionOverrideText[locale];
  const [pickingDay, setPickingDay] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>(
    balance.singleSlotOptions[0]?.slot ?? '',
  );
  const isIncrease = balance.deltaSubTMin > 0;
  const absSubT = Math.abs(balance.deltaSubTMin);
  const absEasy = Math.abs(balance.actualEasyDelta);
  const absTotal = Math.abs(balance.totalDeltaMin);
  const pctStr = formatVolumePercent(projectedSubTPct, locale);
  const evenDays = balance.evenDistribution.map(formatSlotLabel).join(', ');
  const isCapped =
    Math.abs(balance.actualEasyDelta) < Math.abs(balance.requestedEasyDelta);

  const message = (isIncrease ? c.balanceIncrease : c.balanceDecrease)
    .replace('{subT}', String(absSubT))
    .replace('{easy}', String(absEasy))
    .replace('{total}', String(absTotal))
    .replace('{pct}', pctStr);

  const evenBtnLabel = (isIncrease ? c.balanceEvenAdd : c.balanceEvenReduce)
    .replace('{easy}', String(absEasy))
    .replace('{days}', evenDays);

  const chosenSingle = balance.singleSlotOptions.find(
    (o) => o.slot === selectedSlot,
  );

  return (
    <div className="sie-balance-banner" role="status" aria-live="polite">
      <div className="sie-balance-text">
        <strong>{c.balanceTitle}:</strong> {message}
        {isCapped && (
          <span className="sie-balance-capped">
            {' '}
            {c.balanceCapped
              .replace('{actual}', String(absEasy))
              .replace(
                '{requested}',
                String(Math.abs(balance.requestedEasyDelta)),
              )}
          </span>
        )}
      </div>
      <div className="sie-balance-actions">
        <button
          type="button"
          className="sie-balance-btn sie-balance-btn--primary"
          onClick={() => onApplyAllocations(balance.evenDistribution)}
        >
          {evenBtnLabel}
        </button>
        {balance.singleSlotOptions.length > 0 && (
          <button
            type="button"
            className="sie-balance-btn"
            aria-expanded={pickingDay}
            onClick={() => setPickingDay((v) => !v)}
          >
            {c.balancePickDay}
          </button>
        )}
        <button
          type="button"
          className="sie-balance-btn sie-balance-btn--ghost"
          onClick={onDismiss}
        >
          {c.balanceKeepEasy}
        </button>
      </div>
      {pickingDay && balance.singleSlotOptions.length > 0 && (
        <div className="sie-balance-pick-row">
          <select
            className="sie-select"
            aria-label={c.balancePickDay}
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value)}
          >
            {balance.singleSlotOptions.map((opt) => (
              <option key={opt.slot} value={opt.slot}>
                {formatSlotLabel(opt)}: {opt.fromMin} → {opt.toMin}{' '}
                {c.durationMinShort} (
                {opt.deltaMin > 0 ? `+${opt.deltaMin}` : opt.deltaMin})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="sie-balance-btn sie-balance-btn--primary"
            disabled={!chosenSingle}
            onClick={() => chosenSingle && onApplyAllocations([chosenSingle])}
          >
            {c.balanceApply}
          </button>
        </div>
      )}
    </div>
  );
}
