import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { VdotCopy } from '../../i18n/vdot-page';
import { getConditionsTranslations } from '../../i18n/conditions';
import { trackEvent } from '../../lib/analytics';
import {
  adjustPace,
  adjustPaceRange,
  calculateEnvironmentSlowdownPct,
  conditionsToUserInputFields,
  createDefaultConditions,
} from '../../lib/environment';
import { triggerSupportPrompt } from '../../lib/support-prompt';
import {
  convertPaceString,
  formatPaceRange,
  formatSpeedRange,
  formatTimeInput,
  paceUnitLabel,
  speedUnitLabel,
} from '../../lib/paces';
import { encodePlanInput } from '../../lib/plan-url';
import { calculateTimeFromVDOT, formatPace, formatTime } from '../../lib/vdot';
import {
  computeRaceSplits,
  computeTrackSplits,
  computeVdotReportFromPace,
  computeVdotReportFromTime,
  computeVdotReportFromVdot,
  decodeVdotQuery,
  encodeVdotQuery,
  NSM_REP_KEYS,
  parseCustomDistance,
  parsePaceTime,
  parseRaceTime,
  parseVdotInput,
  resolveDistanceMeters,
  TRACK_SPLIT_DISTANCES,
  VDOT_DISTANCES,
  type VdotDistance,
  type VdotInputMode,
} from '../../lib/vdot-report';
import {
  DISTANCE_METERS,
  type ConditionUnitSystem,
  type EnvironmentConditions,
  type Locale,
  type RaceDistance,
  type Unit,
} from '../../types';
import ConditionsDrawer, { ConditionsToggleButton } from './ConditionsDrawer';

interface Props {
  locale: Locale;
  copy: VdotCopy;
  defaultDistance?: VdotDistance;
  defaultTime?: string;
}

const METERS_PER_MILE = 1609.344;

export const VDOT_CALCULATE_DEBOUNCE_MS = 600;

export function convertVdotPaceInput(
  paceInput: string,
  mode: VdotInputMode,
  fromUnit: Unit,
  toUnit: Unit,
): string {
  if (mode !== 'pace' || fromUnit === toUnit) return paceInput;
  return convertPaceString(paceInput, fromUnit, toUnit);
}

export function syncPostChartPlanLinks(
  root: Pick<Document, 'querySelectorAll'>,
  planHref: string,
  raceDistance: RaceDistance,
  unit: Unit,
): void {
  for (const link of root.querySelectorAll<HTMLAnchorElement>(
    '[data-vdot-chart-plan-link]',
  )) {
    link.setAttribute('href', planHref);
    link.dataset.raceDistance = raceDistance;
    link.dataset.unit = unit;
  }
}

export default function VdotCalculator({
  locale,
  copy,
  defaultDistance = '5K',
  defaultTime = '20:00',
}: Props) {
  const id = useId();
  const drawerId = `${id}-conditions`;
  const condCopy = getConditionsTranslations(locale);
  const [mode, setMode] = useState<VdotInputMode>('time');
  const [distance, setDistance] = useState<RaceDistance>(defaultDistance);
  const [customDistance, setCustomDistance] = useState('8');
  const [customUnit, setCustomUnit] = useState<Unit>('km');
  const [time, setTime] = useState(defaultTime);
  const [paceInput, setPaceInput] = useState('4:00');
  const [vdotInput, setVdotInput] = useState('49.8');
  const [unit, setUnit] = useState<Unit>('km');
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [conditions, setConditions] = useState<EnvironmentConditions>(
    createDefaultConditions,
  );
  const [conditionUnitSystem, setConditionUnitSystem] =
    useState<ConditionUnitSystem>('metric');
  const [pacesTab, setPacesTab] = useState<'paces' | 'splits'>('paces');
  const [expandedDistance, setExpandedDistance] = useState<VdotDistance | null>(
    defaultDistance,
  );

  const slowdownPct = useMemo(
    () => calculateEnvironmentSlowdownPct(conditions),
    [conditions],
  );
  const [copied, setCopied] = useState(false);

  const hasHydrated = useRef(false);
  const userEdited = useRef(false);
  const hasInteracted = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate calculator state from URL query params on mount (SSR-safe).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const decoded = decodeVdotQuery(
      new URLSearchParams(window.location.search),
    );
    if (decoded) {
      setMode(decoded.mode);
      setDistance(decoded.distance);
      if (decoded.customDistance) setCustomDistance(decoded.customDistance);
      setCustomUnit(decoded.customUnit);
      setTime(decoded.time);
      setPaceInput(decoded.pace);
      setVdotInput(decoded.vdot);
      setUnit(decoded.unit);
      setConditionUnitSystem(decoded.unit === 'mile' ? 'imperial' : 'metric');
      if (decoded.distance !== 'custom') {
        setExpandedDistance(decoded.distance);
      }
      userEdited.current = true;
    }
    hasHydrated.current = true;
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const parsedCustom = parseCustomDistance(customDistance);
  const resolvedMeters = useMemo(
    () => resolveDistanceMeters(distance, parsedCustom, customUnit),
    [distance, parsedCustom, customUnit],
  );

  const report = useMemo(() => {
    if (mode === 'vdot') {
      const parsed = parseVdotInput(vdotInput);
      return parsed !== null ? computeVdotReportFromVdot(parsed) : null;
    }
    if (mode === 'pace') {
      return computeVdotReportFromPace(
        distance,
        paceInput,
        unit,
        parsedCustom,
        customUnit,
      );
    }
    return computeVdotReportFromTime(distance, time, parsedCustom, customUnit);
  }, [
    mode,
    distance,
    time,
    paceInput,
    vdotInput,
    unit,
    parsedCustom,
    customUnit,
  ]);

  // Keep the last valid result on screen while the visitor is mid-typing.
  const lastValid = useRef(report);
  if (report) lastValid.current = report;
  const shown = report ?? lastValid.current;

  // Sync valid edits back to the URL query string without creating history spam.
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !hasHydrated.current ||
      !userEdited.current ||
      !report
    ) {
      return;
    }
    const query = encodeVdotQuery({
      mode,
      distance,
      customDistance,
      customUnit,
      time,
      pace: paceInput,
      vdot: vdotInput,
      unit,
    });
    const nextUrl = `${window.location.pathname}?${query}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    report,
    mode,
    distance,
    customDistance,
    customUnit,
    time,
    paceInput,
    vdotInput,
    unit,
  ]);

  const invalidCustom =
    mode !== 'vdot' &&
    distance === 'custom' &&
    customDistance.trim().length > 0 &&
    resolvedMeters === null;

  const showError =
    invalidCustom ||
    (mode === 'time' && time.length >= 4 && !report) ||
    (mode === 'pace' && paceInput.length >= 3 && !report) ||
    (mode === 'vdot' && vdotInput.trim().length >= 2 && !report);

  const hintMessage = showError
    ? invalidCustom
      ? copy.invalidCustomDistance
      : mode === 'pace'
        ? copy.invalidPace
        : mode === 'vdot'
          ? copy.invalidVdot
          : copy.invalidTime
    : mode === 'pace'
      ? copy.paceHint
      : mode === 'vdot'
        ? copy.vdotInputHint
        : copy.timeHint;

  const handleModeChange = (nextMode: VdotInputMode) => {
    if (nextMode === mode) return;
    userEdited.current = true;
    hasInteracted.current = true;
    if (shown) {
      const targetMeters = resolvedMeters ?? DISTANCE_METERS['5K'];
      if (nextMode === 'vdot') {
        setVdotInput(shown.vdot.toFixed(1));
      } else if (nextMode === 'pace') {
        const predictedSeconds = calculateTimeFromVDOT(
          shown.vdot,
          targetMeters,
        );
        setPaceInput(
          formatPace(predictedSeconds / (targetMeters / 1000), unit),
        );
      } else if (nextMode === 'time') {
        const predictedSeconds = calculateTimeFromVDOT(
          shown.vdot,
          targetMeters,
        );
        setTime(formatTime(predictedSeconds));
      }
    }
    setMode(nextMode);
  };

  const handleDistanceChange = (nextDistance: RaceDistance) => {
    userEdited.current = true;
    hasInteracted.current = true;
    setDistance(nextDistance);
    if (nextDistance !== 'custom') {
      setExpandedDistance(nextDistance);
    }
  };

  const handleUnitChange = (nextUnit: Unit) => {
    if (nextUnit === unit) return;
    userEdited.current = true;
    hasInteracted.current = true;
    if (mode === 'pace') {
      setPaceInput(convertVdotPaceInput(paceInput, mode, unit, nextUnit));
    }
    setUnit(nextUnit);
    setConditionUnitSystem(nextUnit === 'mile' ? 'imperial' : 'metric');
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    const query = encodeVdotQuery({
      mode,
      distance,
      customDistance,
      customUnit,
      time,
      pace: paceInput,
      vdot: vdotInput,
      unit,
    });
    const shareUrl = `${window.location.origin}${window.location.pathname}?${query}`;
    if (report) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${query}${window.location.hash}`,
      );
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.setAttribute('readonly', '');
        input.style.position = 'absolute';
        input.style.left = '-9999px';
        document.body.appendChild(input);
        input.select();
        const copiedOk = document.execCommand('copy');
        document.body.removeChild(input);
        if (!copiedOk) return;
      }
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2500);
      triggerSupportPrompt('vdot_copy');
    } catch {
      // Ignore clipboard permission failures gracefully.
    }
  };

  const unitLabel = unit === 'km' ? '/km' : '/mi';
  const pace = (secondsPerKm: number) => formatPace(secondsPerKm, unit);
  const adjPace = (secondsPerKm: number) =>
    formatPace(adjustPace(secondsPerKm, slowdownPct), unit);
  const per400 = (secondsPerKm: number) =>
    formatTime(adjustPace(secondsPerKm, slowdownPct) * 0.4);
  const formatSeaLevel = (seaLevelPace: string) =>
    condCopy.seaLevelPace.replace('{pace}', seaLevelPace);

  const planHref = useMemo(() => {
    const fiveKFallback =
      shown?.equivalents.find((e) => e.distance === '5K')?.seconds ?? 1200;
    const envFields = conditionsToUserInputFields(conditions);

    if (mode === 'time' && report) {
      const seconds = parseRaceTime(time);
      return `/${locale}/plan?${encodePlanInput({
        raceDistance: distance,
        raceTime: seconds ? formatTime(seconds) : defaultTime,
        ...(distance === 'custom' && parsedCustom
          ? { customDistance: parsedCustom, customDistanceUnit: customUnit }
          : {}),
        weeklyHours: 6,
        unit,
        ...envFields,
      })}`;
    }

    if (mode === 'pace' && report && resolvedMeters) {
      const secondsPerUnit = parsePaceTime(paceInput);
      const unitMeters = unit === 'mile' ? METERS_PER_MILE : 1000;
      const totalSeconds = secondsPerUnit
        ? (resolvedMeters / unitMeters) * secondsPerUnit
        : fiveKFallback;
      return `/${locale}/plan?${encodePlanInput({
        raceDistance: distance,
        raceTime: formatTime(totalSeconds),
        ...(distance === 'custom' && parsedCustom
          ? { customDistance: parsedCustom, customDistanceUnit: customUnit }
          : {}),
        weeklyHours: 6,
        unit,
        ...envFields,
      })}`;
    }

    return `/${locale}/plan?${encodePlanInput({
      raceDistance: '5K',
      raceTime: formatTime(fiveKFallback),
      weeklyHours: 6,
      unit,
      ...envFields,
    })}`;
  }, [
    shown,
    mode,
    report,
    time,
    distance,
    defaultTime,
    parsedCustom,
    customUnit,
    unit,
    resolvedMeters,
    paceInput,
    locale,
    conditions,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    syncPostChartPlanLinks(document, planHref, distance, unit);
  }, [planHref, distance, unit]);

  useEffect(() => {
    if (!hasInteracted.current || !report) return;
    const timer = window.setTimeout(() => {
      trackEvent('vdot_calculate', {
        locale,
        raceDistance: distance,
        unit,
        vdot: Number(report.vdot.toFixed(1)),
      });
    }, VDOT_CALCULATE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [
    locale,
    mode,
    distance,
    customDistance,
    customUnit,
    time,
    paceInput,
    vdotInput,
    unit,
    report,
  ]);

  if (!shown) return null;
  const { paces } = shown;
  const zones = [
    {
      key: 'easy',
      ...copy.zones.easy,
      pace: `${adjPace(paces.easy.min)}–${adjPace(paces.easy.max)}`,
      basePace:
        slowdownPct > 0
          ? `${pace(paces.easy.min)}–${pace(paces.easy.max)}`
          : undefined,
      rep: '',
    },
    {
      key: 'marathon',
      ...copy.zones.marathon,
      pace: adjPace(paces.marathon),
      basePace: slowdownPct > 0 ? pace(paces.marathon) : undefined,
      rep: '',
    },
    {
      key: 'threshold',
      ...copy.zones.threshold,
      pace: adjPace(paces.threshold),
      basePace: slowdownPct > 0 ? pace(paces.threshold) : undefined,
      rep: per400(paces.threshold),
    },
    {
      key: 'interval',
      ...copy.zones.interval,
      pace: adjPace(paces.interval),
      basePace: slowdownPct > 0 ? pace(paces.interval) : undefined,
      rep: per400(paces.interval),
    },
    {
      key: 'repetition',
      ...copy.zones.repetition,
      pace: adjPace(paces.repetition),
      basePace: slowdownPct > 0 ? pace(paces.repetition) : undefined,
      rep: per400(paces.repetition),
    },
  ];

  const adjustedVdotPaces =
    slowdownPct > 0
      ? {
          easy: {
            min: adjustPace(paces.easy.min, slowdownPct),
            max: adjustPace(paces.easy.max, slowdownPct),
          },
          marathon: adjustPace(paces.marathon, slowdownPct),
          threshold: adjustPace(paces.threshold, slowdownPct),
          interval: adjustPace(paces.interval, slowdownPct),
          repetition: adjustPace(paces.repetition, slowdownPct),
        }
      : paces;
  const trackSplitRows = computeTrackSplits(adjustedVdotPaces);
  const outputFor =
    mode === 'vdot'
      ? `${id}-vdot`
      : mode === 'pace'
        ? `${id}-distance ${id}-pace`
        : `${id}-distance ${id}-time`;

  return (
    <div className="vc">
      <form className="vc-input" onSubmit={(e) => e.preventDefault()}>
        <h2 className="vc-input-title">{copy.calcTitle}</h2>
        <div
          className="vc-segmented"
          role="tablist"
          aria-label={copy.modes.label}
        >
          {(['time', 'pace', 'vdot'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={`vc-segmented-btn ${mode === m ? 'is-active' : ''}`}
              onClick={() => handleModeChange(m)}
            >
              {copy.modes[m]}
            </button>
          ))}
        </div>

        {mode === 'vdot' ? (
          <div className="vc-fields vc-fields-single">
            <div className="form-group">
              <label className="form-label" htmlFor={`${id}-vdot`}>
                {copy.vdotInput}
              </label>
              <input
                id={`${id}-vdot`}
                className="form-input vc-time"
                inputMode="decimal"
                autoComplete="off"
                placeholder={copy.vdotPlaceholder}
                value={vdotInput}
                aria-invalid={showError}
                aria-describedby={`${id}-hint`}
                onChange={(e) => {
                  userEdited.current = true;
                  hasInteracted.current = true;
                  setVdotInput(e.target.value.replace(/[^\d.,]/g, ''));
                }}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="vc-fields">
              <div className="form-group">
                <div className="vc-label-row">
                  <label className="form-label" htmlFor={`${id}-distance`}>
                    {copy.distance}
                  </label>
                  <span className="vc-label-note">{copy.customSupported}</span>
                </div>
                <select
                  id={`${id}-distance`}
                  className="form-select"
                  value={distance}
                  onChange={(e) =>
                    handleDistanceChange(e.target.value as RaceDistance)
                  }
                >
                  {VDOT_DISTANCES.map((d) => (
                    <option key={d} value={d}>
                      {copy.distances[d]}
                    </option>
                  ))}
                  <option value="custom">{copy.distances.custom}</option>
                </select>
              </div>

              {mode === 'time' ? (
                <div className="form-group">
                  <label className="form-label" htmlFor={`${id}-time`}>
                    {copy.time}
                  </label>
                  <input
                    id={`${id}-time`}
                    className="form-input vc-time"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={copy.timePlaceholder}
                    value={time}
                    aria-invalid={showError && !invalidCustom}
                    aria-describedby={`${id}-hint`}
                    onChange={(e) => {
                      userEdited.current = true;
                      hasInteracted.current = true;
                      setTime(formatTimeInput(e.target.value, true));
                    }}
                  />
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label" htmlFor={`${id}-pace`}>
                    {copy.pace} ({unitLabel})
                  </label>
                  <input
                    id={`${id}-pace`}
                    className="form-input vc-time"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={copy.pacePlaceholder}
                    value={paceInput}
                    aria-invalid={showError && !invalidCustom}
                    aria-describedby={`${id}-hint`}
                    onChange={(e) => {
                      userEdited.current = true;
                      hasInteracted.current = true;
                      setPaceInput(formatTimeInput(e.target.value, false));
                    }}
                  />
                </div>
              )}
            </div>

            {distance === 'custom' && (
              <div className="vc-custom-row">
                <div className="form-group">
                  <label
                    className="form-label"
                    htmlFor={`${id}-custom-distance`}
                  >
                    {copy.customDistance}
                  </label>
                  <div className="vc-custom-control">
                    <input
                      id={`${id}-custom-distance`}
                      className="form-input vc-custom-input"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={copy.customDistancePlaceholder}
                      value={customDistance}
                      aria-invalid={invalidCustom}
                      aria-describedby={`${id}-hint`}
                      onChange={(e) => {
                        userEdited.current = true;
                        setCustomDistance(
                          e.target.value.replace(/[^\d.,]/g, ''),
                        );
                      }}
                    />
                    <div
                      className="vc-segmented vc-segmented-compact"
                      role="group"
                      aria-label={copy.customDistance}
                    >
                      {(['km', 'mile'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          className={`vc-segmented-btn ${customUnit === u ? 'is-active' : ''}`}
                          aria-pressed={customUnit === u}
                          onClick={() => {
                            userEdited.current = true;
                            setCustomUnit(u);
                          }}
                        >
                          {u === 'km' ? 'km' : 'mi'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <p
          id={`${id}-hint`}
          className={showError ? 'vc-hint is-error' : 'vc-hint'}
        >
          {hintMessage}
        </p>
        <div className="vc-toolbar">
          <div className="vc-controls">
            <div className="unit-toggle" role="group" aria-label={copy.unit}>
              {(['km', 'mile'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  className={`unit-toggle-btn ${unit === u ? 'is-active' : ''}`}
                  aria-pressed={unit === u}
                  onClick={() => handleUnitChange(u)}
                >
                  {u === 'km' ? 'km' : 'mi'}
                </button>
              ))}
            </div>
            <ConditionsToggleButton
              locale={locale}
              isOpen={conditionsOpen}
              slowdownPct={slowdownPct}
              drawerId={drawerId}
              onToggle={() => setConditionsOpen((open) => !open)}
            />
          </div>

          <button
            type="button"
            className={`vc-copy-btn ${copied ? 'is-copied' : ''}`}
            onClick={handleCopyLink}
            aria-live="polite"
          >
            {copied ? (
              <svg
                className="vc-copy-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg
                className="vc-copy-icon"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            )}
            <span>{copied ? copy.linkCopied : copy.copyLink}</span>
          </button>
        </div>
      </form>

      <output className="vc-score" htmlFor={outputFor}>
        <span className="vc-score-label">{copy.vdotLabel}</span>
        <strong className="vc-score-value">
          {shown.vdot.toLocaleString(locale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}
        </strong>
        <span className="vc-score-note">
          {shown.inTableRange ? copy.vdotNote : copy.outOfRange}
        </span>
      </output>

      {conditionsOpen && (
        <div className="vc-conditions">
          <ConditionsDrawer
            locale={locale}
            conditions={conditions}
            unitSystem={conditionUnitSystem}
            slowdownPct={slowdownPct}
            drawerId={drawerId}
            variant="embedded"
            onChange={setConditions}
            onUnitSystemChange={setConditionUnitSystem}
            onReset={() => setConditions(createDefaultConditions())}
          />
        </div>
      )}

      <div className="vc-block">
        <section className="vc-nsm" aria-labelledby={`${id}-nsm`}>
          <div className="vc-block-head">
            <h2 id={`${id}-nsm`}>{copy.nsm.title}</h2>
            <p>{copy.nsm.intro}</p>
          </div>
          <table className="vc-nsm-table" aria-labelledby={`${id}-nsm`}>
            <thead>
              <tr>
                <th scope="col">{copy.nsm.duration}</th>
                <th scope="col">
                  {copy.nsm.road} <span>{paceUnitLabel(unit)}</span>
                </th>
                <th scope="col">
                  {copy.nsm.treadmill} <span>{speedUnitLabel(unit)}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {NSM_REP_KEYS.map((key) => {
                const baseRange = shown.nsmRanges[key];
                const range =
                  slowdownPct > 0
                    ? adjustPaceRange(baseRange, slowdownPct)
                    : baseRange;
                return (
                  <tr key={key}>
                    <th scope="row">{copy.nsm.reps[key]}</th>
                    <td>
                      <span>{formatPaceRange(range, unit)}</span>
                      {slowdownPct > 0 && (
                        <span className="vc-pace-base">
                          ({formatSeaLevel(formatPaceRange(baseRange, unit))})
                        </span>
                      )}
                    </td>
                    <td>
                      <span>{formatSpeedRange(range, unit)}</span>
                      {slowdownPct > 0 && (
                        <span className="vc-pace-base">
                          ({formatSeaLevel(formatSpeedRange(baseRange, unit))})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section aria-labelledby={`${id}-paces`}>
          <div className="vc-block-head vc-block-head-row">
            <div>
              <h2 id={`${id}-paces`}>{copy.pacesTitle}</h2>
              <p>{copy.pacesIntro}</p>
            </div>
            <div
              className="vc-segmented vc-segmented-compact"
              role="tablist"
              aria-label={copy.pacesViewLabel}
            >
              <button
                type="button"
                role="tab"
                aria-selected={pacesTab === 'paces'}
                className={`vc-segmented-btn ${pacesTab === 'paces' ? 'is-active' : ''}`}
                onClick={() => setPacesTab('paces')}
              >
                {copy.pacesTab}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={pacesTab === 'splits'}
                className={`vc-segmented-btn ${pacesTab === 'splits' ? 'is-active' : ''}`}
                onClick={() => setPacesTab('splits')}
              >
                {copy.trackSplitsTab}
              </button>
            </div>
          </div>

          {pacesTab === 'paces' ? (
            <table className="vc-table">
              <thead>
                <tr>
                  <th scope="col">{copy.zoneCol}</th>
                  <th scope="col" className="vc-num">
                    {copy.paceCol} {unitLabel}
                  </th>
                  <th scope="col" className="vc-num">
                    {copy.per400Col}
                  </th>
                </tr>
              </thead>
              <tbody>
                {zones.map((zone) => (
                  <tr key={zone.key} className={`vc-zone vc-zone-${zone.key}`}>
                    <th scope="row">
                      <span className="vc-zone-name">{zone.name}</span>
                      <span className="vc-zone-use">{zone.use}</span>
                    </th>
                    <td className="vc-num vc-strong">
                      <span>{zone.pace}</span>
                      {zone.basePace && (
                        <span className="vc-pace-base">
                          ({formatSeaLevel(zone.basePace)})
                        </span>
                      )}
                    </td>
                    <td className="vc-num">{zone.rep}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div
              className="vc-table-scroll"
              role="region"
              tabIndex={0}
              aria-label={copy.trackSplitsTab}
            >
              <table className="vc-table vc-splits-table">
                <thead>
                  <tr>
                    <th scope="col">{copy.zoneCol}</th>
                    {TRACK_SPLIT_DISTANCES.map((meters) => (
                      <th key={meters} scope="col" className="vc-num">
                        {meters} m
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trackSplitRows.map((row) => (
                    <tr
                      key={row.zone}
                      className={`vc-zone vc-zone-${row.zone}`}
                    >
                      <th scope="row">
                        <span className="vc-zone-name">
                          {copy.zones[row.zone].name}
                        </span>
                      </th>
                      {TRACK_SPLIT_DISTANCES.map((meters) => (
                        <td
                          key={meters}
                          className={`vc-num ${meters === 1000 ? 'vc-split-key' : ''}`}
                        >
                          {formatTime(row.splits[meters])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="vc-block" aria-labelledby={`${id}-equiv`}>
        <div className="vc-block-head">
          <h2 id={`${id}-equiv`}>{copy.equivTitle}</h2>
          <p>{copy.equivIntro}</p>
        </div>

        <div className="vc-equiv-list">
          {shown.equivalents.map((e) => {
            const isExpanded = expandedDistance === e.distance;
            const isSelectedInput = mode !== 'vdot' && e.distance === distance;
            const splits = isExpanded
              ? computeRaceSplits(DISTANCE_METERS[e.distance], e.seconds, unit)
              : [];
            const splitsId = `${id}-splits-${e.distance}`;

            return (
              <div
                key={e.distance}
                className={`vc-equiv-item ${isExpanded ? 'is-expanded' : ''} ${isSelectedInput ? 'is-input' : ''}`}
              >
                <button
                  type="button"
                  className="vc-equiv-row"
                  aria-expanded={isExpanded}
                  aria-controls={
                    isExpanded && splits.length > 0 ? splitsId : undefined
                  }
                  onClick={() =>
                    setExpandedDistance(isExpanded ? null : e.distance)
                  }
                >
                  <span className="vc-equiv-name">
                    <svg
                      className="vc-equiv-chevron"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <span>{copy.distances[e.distance]}</span>
                  </span>
                  <span className="vc-equiv-metrics">
                    <span className="vc-equiv-pace">
                      {pace(e.seconds / (DISTANCE_METERS[e.distance] / 1000))}
                      {unitLabel}
                    </span>
                    <span className="vc-equiv-time">
                      {formatTime(e.seconds)}
                    </span>
                  </span>
                  <span className="sr-only">
                    {` ${isExpanded ? copy.hideSplits : copy.showSplits}`}
                  </span>
                </button>

                {isExpanded && splits.length > 0 && (
                  <div
                    id={splitsId}
                    className="vc-race-splits"
                    role="region"
                    tabIndex={0}
                    aria-label={`${copy.distances[e.distance]}: ${copy.raceSplitsLabel}`}
                  >
                    {splits.map((split) => (
                      <span key={split.label} className="vc-split-chip">
                        <span className="vc-split-chip-dist">
                          {split.label}
                        </span>
                        <strong className="vc-split-chip-time">
                          {formatTime(split.cumulativeSeconds)}
                        </strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <aside className="vc-cta">
        <div>
          <h2>{copy.ctaTitle}</h2>
          <p>{copy.ctaText}</p>
        </div>
        <a
          className="btn btn-primary btn-lg"
          href={planHref}
          data-vdot-plan-link
          onClick={() =>
            trackEvent('vdot_plan_click', {
              locale,
              raceDistance: distance,
              unit,
              placement: 'vdot-results',
            })
          }
        >
          {copy.ctaButton}
        </a>
      </aside>
    </div>
  );
}
