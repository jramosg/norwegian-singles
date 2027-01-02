import {
  formatWeeklyDuration,
  formatVolumePercent,
} from '../../lib/weekly-volume';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { panelProps, tabIndexForKey, tabProps } from './tabs';
import { computeLivePreview } from '../../lib/live-preview';
import { trackEvent } from '../../lib/analytics';
import {
  formatWeeklyPlanLabelWithUnit,
  type LivePreviewCopy,
} from '../../i18n/island-copy-client';
import type { Locale, SubTMode, Unit, UserInput } from '../../types';
import './LivePreview.css';

export const LIVE_PREVIEW_COMPUTE_DEBOUNCE_MS = 600;
const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/jramosg';

export default function LivePreview({
  locale,
  copy,
  input,
  distanceLabel,
  validHours,
  onSubTModeChange,
  onUnitChange,
  seoPage,
  submitting = false,
  onOpenFullPlan,
}: {
  locale: Locale;
  copy: LivePreviewCopy;
  input: UserInput;
  distanceLabel: string;
  validHours: boolean;
  onSubTModeChange?: (mode: SubTMode) => void;
  onUnitChange: (unit: Unit) => void;
  seoPage?: string;
  submitting?: boolean;
  onOpenFullPlan?: () => void;
}) {
  const [localSubTMode, setLocalSubTMode] = useState<SubTMode>(
    input.subTMode === 'distance' ? 'distance' : 'time',
  );
  const activeSubTMode: SubTMode = onSubTModeChange
    ? input.subTMode === 'distance'
      ? 'distance'
      : 'time'
    : localSubTMode;
  const handleSubTModeChange = (mode: SubTMode) => {
    if (onSubTModeChange) onSubTModeChange(mode);
    else setLocalSubTMode(mode);
  };
  const livePreview = useMemo(
    () =>
      computeLivePreview(
        validHours
          ? { ...input, subTMode: activeSubTMode }
          : {
              ...input,
              weeklyHours: 6,
              raceTime: undefined,
              subTMode: activeSubTMode,
              thresholdPace: undefined,
            },
      ),
    [activeSubTMode, input, validHours],
  );
  const effectiveDistanceLabel = livePreview.isSample ? '5K' : distanceLabel;
  const prefix = useId();
  const displayUnitLabelId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastComputedKeyRef = useRef<string | null>(null);
  const [outputTab, setOutputTab] = useState<'nsa' | 'vdot'>('nsa');
  const [vdotSubTab, setVdotSubTab] = useState<'training' | 'equivalent'>(
    'training',
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('nsm:monetization-refresh'));
  }, []);

  const resolvedSeoPage =
    seoPage ??
    (typeof document === 'undefined'
      ? ''
      : document.documentElement.dataset.seoPage || window.location.pathname);

  useEffect(() => {
    if (livePreview.isSample) {
      lastComputedKeyRef.current = null;
      return;
    }

    const computeKey =
      livePreview.inputMode === 'threshold'
        ? `threshold|${livePreview.effectiveThresholdPace ?? ''}|${livePreview.effectiveThresholdPaceUnit ?? livePreview.unit}|${livePreview.weeklyPlan.hours}|${livePreview.unit}`
        : `${livePreview.effectiveRaceDistance}|${livePreview.effectiveRaceTime}|${livePreview.weeklyPlan.hours}|${livePreview.unit}`;
    if (lastComputedKeyRef.current === computeKey) return;

    const timer = setTimeout(() => {
      lastComputedKeyRef.current = computeKey;
      trackEvent('live_preview_compute', {
        locale,
        raceDistance:
          livePreview.inputMode === 'threshold'
            ? 'threshold'
            : livePreview.effectiveRaceDistance,
        weeklyHours: livePreview.weeklyPlan.hours,
        unit: livePreview.unit,
        seoPage: resolvedSeoPage,
      });
    }, LIVE_PREVIEW_COMPUTE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    livePreview.effectiveRaceDistance,
    livePreview.effectiveRaceTime,
    livePreview.effectiveThresholdPace,
    livePreview.effectiveThresholdPaceUnit,
    livePreview.inputMode,
    livePreview.isSample,
    livePreview.unit,
    livePreview.weeklyPlan.hours,
    locale,
    resolvedSeoPage,
  ]);

  const handleOutputTabChange = (nextTab: 'nsa' | 'vdot') => {
    if (nextTab === outputTab) return;
    setOutputTab(nextTab);
    trackEvent('live_preview_tab_switch', {
      locale,
      tab: nextTab,
      subTab: nextTab === 'vdot' ? vdotSubTab : undefined,
      isSample: livePreview.isSample,
      seoPage: resolvedSeoPage,
    });
  };

  const handleVdotSubTabChange = (nextSubTab: 'training' | 'equivalent') => {
    if (nextSubTab === vdotSubTab) return;
    setVdotSubTab(nextSubTab);
    trackEvent('live_preview_tab_switch', {
      locale,
      tab: 'vdot',
      subTab: nextSubTab,
      isSample: livePreview.isSample,
      seoPage: resolvedSeoPage,
    });
  };

  const handleOpenFullPlanClick = () => {
    trackEvent('live_preview_cta_click', {
      locale,
      tab: outputTab,
      seoPage: resolvedSeoPage,
    });
    onOpenFullPlan?.();
  };

  const T = copy.labels;

  const formattedPlanLabel = formatWeeklyPlanLabelWithUnit(
    livePreview.weeklyPlan.label,
    locale,
    copy.hoursPerWeek,
  );

  const thresholdPaceUnitSuffix =
    livePreview.effectiveThresholdPaceUnit === 'mile' ? '/mi' : '/km';
  const inputSummary =
    !livePreview.isSample &&
    livePreview.inputMode === 'threshold' &&
    livePreview.effectiveThresholdPace
      ? `${livePreview.effectiveThresholdPace}${thresholdPaceUnitSuffix} LT2`
      : `${livePreview.effectiveRaceTime} ${effectiveDistanceLabel}`;

  const badgeText = `${
    livePreview.isSample ? T.sampleBadge : T.liveBadge
  } · ${inputSummary} · ${validHours && input.weeklyHours >= 9 ? copy.weeklyTarget + ' ' + formatWeeklyDuration(input.weeklyHours * 60) : formattedPlanLabel}`;

  const shortDays = copy.shortDayNames;

  return (
    <aside
      className="tf-output-panel surface-dark"
      aria-label={outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
    >
      <div className="tf-output-body">
        <div className="tf-output-topbar">
          <span
            role="status"
            className={`tf-output-badge ${
              livePreview.isSample ? 'is-sample' : 'is-live'
            }`}
          >
            {badgeText}
            {validHours && input.weeklyHours >= 9 && (
              <>
                <br />
                {copy.summaryWeeklyTime}{' '}
                {formatWeeklyDuration(livePreview.volume.totalMinutes)} · Sub-T{' '}
                {livePreview.volume.subTMinutes} min (
                {formatVolumePercent(livePreview.volume.subTPercent, locale)}%)
                {livePreview.volume.xMinutes > 0 && (
                  <>
                    <br />X {livePreview.volume.xMinutes} min · {copy.quality}{' '}
                    {formatVolumePercent(
                      livePreview.volume.qualityPercent,
                      locale,
                    )}
                    %
                  </>
                )}
              </>
            )}
          </span>

          <div
            className="tf-output-tabs"
            role="tablist"
            aria-label={T.outputTabsLabel}
          >
            {(['nsa', 'vdot'] as const).map((id, i) => (
              <button
                key={id}
                type="button"
                ref={(el) => {
                  refs.current[i] = el;
                }}
                {...tabProps(prefix, id, outputTab)}
                className={
                  'tf-output-tab' + (outputTab === id ? ' is-active' : '')
                }
                onClick={() => handleOutputTabChange(id)}
                onKeyDown={(event) => {
                  const next = tabIndexForKey(event.key, i, 2);
                  if (next === null) return;
                  event.preventDefault();
                  handleOutputTabChange(next === 0 ? 'nsa' : 'vdot');
                  refs.current[next]?.focus();
                }}
              >
                {id === 'nsa' ? T.tabNsa : T.tabVdot}
              </button>
            ))}
          </div>
        </div>
        <div className="tf-output-head">
          <div className="tf-output-title-row">
            <h3 className="tf-output-title">
              {outputTab === 'nsa' ? T.tabNsa : T.tabVdot}
            </h3>
            {outputTab === 'nsa' && (
              <div
                className="tf-vdot-subtabs"
                role="group"
                aria-label={copy.subTModeAria}
              >
                {(
                  [
                    { value: 'time' as const, label: copy.subTTime },
                    {
                      value: 'distance' as const,
                      label: copy.subTDistance,
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={activeSubTMode === opt.value}
                    className={`tf-vdot-subtab ${
                      activeSubTMode === opt.value ? 'is-active' : ''
                    }`}
                    onClick={() => handleSubTModeChange(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            {outputTab === 'vdot' && livePreview.vdot && (
              <div className="tf-vdot-meta">
                <span className="tf-vdot-pill">
                  VDOT <strong>{livePreview.vdot.vdot}</strong>
                </span>
                <div
                  className="tf-vdot-subtabs"
                  role="group"
                  aria-label={T.tabVdot}
                >
                  <button
                    type="button"
                    aria-pressed={vdotSubTab === 'training'}
                    className={`tf-vdot-subtab ${
                      vdotSubTab === 'training' ? 'is-active' : ''
                    }`}
                    onClick={() => handleVdotSubTabChange('training')}
                  >
                    {T.vdotTraining}
                  </button>
                  <button
                    type="button"
                    aria-pressed={vdotSubTab === 'equivalent'}
                    className={`tf-vdot-subtab ${
                      vdotSubTab === 'equivalent' ? 'is-active' : ''
                    }`}
                    onClick={() => handleVdotSubTabChange('equivalent')}
                  >
                    {T.vdotEquivalent}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="tf-output-display-unit">
            <span
              className="tf-output-display-unit-label"
              id={displayUnitLabelId}
            >
              {T.displayUnit}
            </span>
            <div
              className="unit-toggle tf-output-unit-toggle"
              role="group"
              aria-labelledby={displayUnitLabelId}
            >
              {(['km', 'mile'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={livePreview.unit === u}
                  className={`unit-toggle-btn ${
                    livePreview.unit === u ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    if (u === livePreview.unit) return;
                    onUnitChange(u);
                  }}
                >
                  {u === 'km' ? 'km' : 'mi'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          {...panelProps(prefix, 'nsa', outputTab)}
          className="tf-session-list"
        >
          {livePreview.weekSessions.map((row) => {
            const dayLabel = shortDays[row.dayIndex] ?? '';
            const detailText =
              row.kind === 'subT'
                ? copy.totalMinutes.replace(
                    '{minutes}',
                    String(row.totalDurationMin),
                  )
                : null;
            const easyTitle = row.doubleDurationsMin
              ? T.doubleEasySession
                  .replace('{morning}', String(row.doubleDurationsMin[0]))
                  .replace('{afternoon}', String(row.doubleDurationsMin[1]))
              : T.easySession.replace(
                  '{minutes}',
                  String(row.totalDurationMin),
                );

            return (
              <div
                className="tf-session-card"
                key={`${row.dayIndex}-${row.part}`}
              >
                <span className="tf-session-day">
                  {dayLabel}
                  {row.part && (
                    <>
                      <br />
                      {row.part === 'morning' ? copy.morning : copy.afternoon}
                    </>
                  )}
                </span>
                <div className="tf-session-main">
                  {row.kind === 'subT' ? (
                    <>
                      <strong>
                        {row.repDistanceLabel
                          ? `${row.reps} × ${row.repDistanceLabel}`
                          : `${row.reps} × ${row.repDurationMin} min`}
                      </strong>
                      {detailText && (
                        <span className="tf-session-detail">
                          ({detailText})
                        </span>
                      )}
                    </>
                  ) : (
                    <strong>
                      {row.kind === 'x'
                        ? `X · ${row.reps ?? 18} × 45/15 · 55 min`
                        : easyTitle}
                    </strong>
                  )}
                </div>
                <div className="tf-session-pace-wrap">
                  <em className="tf-session-pace">{row.paceWithUnit}</em>
                  <span className="tf-session-speed">{row.treadmillSpeed}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div
          {...panelProps(prefix, 'vdot', outputTab)}
          className="tf-vdot-panel"
        >
          {livePreview.vdot && !livePreview.vdot.inTableRange && (
            <p className="tf-vdot-note">{T.vdotOutOfRange}</p>
          )}
          {livePreview.vdot && vdotSubTab === 'training' && (
            <div className="tf-vdot-rows">
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotEasy}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.easyRange}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotMarathon}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.marathon}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotThreshold}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.threshold}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotInterval}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.interval}
                </em>
              </div>
              <div className="tf-vdot-row">
                <span className="tf-vdot-label">{T.vdotRepetition}</span>
                <em className="tf-session-pace">
                  {livePreview.vdot.zones.repetition}
                </em>
              </div>
            </div>
          )}

          {livePreview.vdot && vdotSubTab === 'equivalent' && (
            <div className="tf-vdot-rows">
              {livePreview.vdot.raceEquivalents.map((eq) => (
                <div className="tf-vdot-row" key={eq.distance}>
                  <span className="tf-vdot-label">
                    {copy.equivLabels[
                      eq.distance as keyof LivePreviewCopy['equivLabels']
                    ] ?? eq.distance}
                  </span>
                  <div className="tf-vdot-equiv-values">
                    <span className="tf-vdot-equiv-time">{eq.time}</span>
                    <em className="tf-session-pace">{eq.paceWithUnit}</em>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="tf-output-footer">
        <div className="tf-output-cta-group">
          <button
            type="button"
            className="tf-output-cta-btn"
            disabled={submitting}
            onClick={handleOpenFullPlanClick}
          >
            <span>{submitting ? '...' : T.ctaButton}</span>
            {!submitting && (
              <svg
                aria-hidden="true"
                className="tf-output-cta-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            )}
          </button>
          <p className="tf-output-cta-caption">{T.ctaCaption}</p>
        </div>

        <div
          className="tf-output-support"
          data-monetization-block="live-preview-support"
          data-placement="live-preview"
        >
          <span className="tf-output-support-copy">
            <svg
              aria-hidden="true"
              className="tf-output-support-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
              <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
            </svg>
            <span>{T.supportPrompt}</span>
          </span>
          <a
            className="tf-output-support-link"
            href={BUY_ME_A_COFFEE_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-monetization="support"
            data-placement="live-preview"
            data-item="buy-me-a-coffee"
          >
            {copy.supportFloatingButton}
          </a>
        </div>
      </div>
    </aside>
  );
}
