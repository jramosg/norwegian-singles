import { useId } from 'react';
import type {
  ConditionUnitSystem,
  EnvironmentConditions,
  Locale,
  MoistureMode,
} from '../../types';
import { getConditionsTranslations } from '../../i18n/conditions';
import {
  MAX_ALTITUDE_M,
  MAX_DEW_POINT_C,
  MAX_HUMIDITY_PCT,
  MAX_TEMP_C,
  MIN_ALTITUDE_M,
  MIN_DEW_POINT_C,
  MIN_HUMIDITY_PCT,
  MIN_TEMP_C,
  celsiusToFahrenheit,
  dewPointFromHumidity,
  fahrenheitToCelsius,
  feetToMeters,
  humidityFromDewPoint,
  isDefaultConditions,
  metersToFeet,
} from '../../lib/environment';

function formatPercent(pct: number, locale: Locale): string {
  return pct.toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

interface ToggleButtonProps {
  locale: Locale;
  isOpen: boolean;
  slowdownPct: number;
  drawerId: string;
  onToggle: () => void;
}

export function ConditionsToggleButton({
  locale,
  isOpen,
  slowdownPct,
  drawerId,
  onToggle,
}: ToggleButtonProps) {
  const copy = getConditionsTranslations(locale);
  const isActive = slowdownPct > 0;

  return (
    <>
      <button
        type="button"
        className={`cd-pill ${isActive ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
        aria-expanded={isOpen}
        aria-controls={drawerId}
        aria-label={copy.pillAriaLabel}
        onClick={onToggle}
      >
        {isActive ? (
          <span className="cd-pill-dot" aria-hidden="true" />
        ) : (
          <svg
            className="cd-pill-icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
          </svg>
        )}
        <span className="cd-pill-text">
          {isActive
            ? `${copy.pillLabel} · +${formatPercent(slowdownPct, locale)}%`
            : copy.pillLabel}
        </span>
      </button>
      <style>{`
        .cd-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: var(--space-1) var(--space-3);
          font-family: inherit;
          font-size: var(--text-xs);
          font-weight: var(--font-semibold);
          color: var(--color-text-secondary);
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-full);
          cursor: pointer;
          white-space: nowrap;
          transition: all var(--transition-fast);
        }
        .cd-pill:hover {
          color: var(--color-text-primary);
          border-color: var(--color-border-accent);
        }
        .cd-pill.is-open:not(.is-active) {
          color: var(--ink);
          border-color: var(--ink);
          background: var(--mist);
        }
        .cd-pill.is-active {
          color: #78350f;
          background: rgba(254, 243, 199, 0.75);
          border-color: #fcd34d;
        }
        .cd-pill.is-active:hover {
          background: rgba(254, 243, 199, 1);
          border-color: #f59e0b;
        }
        .cd-pill-dot {
          width: 6px;
          height: 6px;
          border-radius: var(--radius-full);
          background: #f59e0b;
          flex-shrink: 0;
        }
        .cd-pill-icon {
          flex-shrink: 0;
          color: var(--color-text-muted);
        }
      `}</style>
    </>
  );
}

interface DrawerProps {
  locale: Locale;
  conditions: EnvironmentConditions;
  unitSystem: ConditionUnitSystem;
  slowdownPct: number;
  drawerId: string;
  variant?: 'card' | 'embedded';
  onChange: (next: EnvironmentConditions) => void;
  onUnitSystemChange: (next: ConditionUnitSystem) => void;
  onReset: () => void;
}

export default function ConditionsDrawer({
  locale,
  conditions,
  unitSystem,
  slowdownPct,
  drawerId,
  variant = 'card',
  onChange,
  onUnitSystemChange,
  onReset,
}: DrawerProps) {
  const id = useId();
  const copy = getConditionsTranslations(locale);
  const isImperial = unitSystem === 'imperial';
  const isActive = slowdownPct > 0;
  const atDefault = isDefaultConditions(conditions);

  const displayTemp = isImperial
    ? Math.round(celsiusToFahrenheit(conditions.tempC))
    : Math.round(conditions.tempC);
  const tempMin = isImperial
    ? Math.round(celsiusToFahrenheit(MIN_TEMP_C))
    : MIN_TEMP_C;
  const tempMax = isImperial
    ? Math.round(celsiusToFahrenheit(MAX_TEMP_C))
    : MAX_TEMP_C;

  const displayDew = isImperial
    ? Math.round(celsiusToFahrenheit(conditions.dewPointC))
    : Math.round(conditions.dewPointC);
  const dewMin = isImperial
    ? Math.round(celsiusToFahrenheit(MIN_DEW_POINT_C))
    : MIN_DEW_POINT_C;
  const dewMax = isImperial
    ? Math.round(celsiusToFahrenheit(MAX_DEW_POINT_C))
    : MAX_DEW_POINT_C;

  const displayAlt = isImperial
    ? Math.round(metersToFeet(conditions.altitudeM) / 100) * 100
    : Math.round(conditions.altitudeM / 50) * 50;
  const altMin = MIN_ALTITUDE_M;
  const altMax = isImperial ? 10000 : MAX_ALTITUDE_M;
  const altStep = isImperial ? 100 : 50;

  const handleTempChange = (rawValue: number) => {
    const tempC = isImperial
      ? Math.round(fahrenheitToCelsius(rawValue) * 10) / 10
      : rawValue;
    onChange({
      ...conditions,
      tempC,
      humidityPct:
        conditions.moistureMode === 'dew'
          ? Math.round(humidityFromDewPoint(tempC, conditions.dewPointC))
          : conditions.humidityPct,
      dewPointC:
        conditions.moistureMode === 'hum'
          ? Math.round(dewPointFromHumidity(tempC, conditions.humidityPct))
          : conditions.dewPointC,
    });
  };

  const handleMoistureModeChange = (mode: MoistureMode) => {
    if (mode === conditions.moistureMode) return;
    if (mode === 'dew') {
      const dewPointC = Math.round(
        dewPointFromHumidity(conditions.tempC, conditions.humidityPct),
      );
      onChange({
        ...conditions,
        moistureMode: 'dew',
        dewPointC: Math.min(
          MAX_DEW_POINT_C,
          Math.max(MIN_DEW_POINT_C, dewPointC),
        ),
      });
    } else {
      const humidityPct = Math.round(
        humidityFromDewPoint(conditions.tempC, conditions.dewPointC),
      );
      onChange({
        ...conditions,
        moistureMode: 'hum',
        humidityPct: Math.min(
          MAX_HUMIDITY_PCT,
          Math.max(MIN_HUMIDITY_PCT, humidityPct),
        ),
      });
    }
  };

  const handleDewChange = (rawValue: number) => {
    const dewPointC = isImperial
      ? Math.round(fahrenheitToCelsius(rawValue) * 10) / 10
      : rawValue;
    onChange({
      ...conditions,
      moistureMode: 'dew',
      dewPointC,
      humidityPct: Math.round(
        humidityFromDewPoint(conditions.tempC, dewPointC),
      ),
    });
  };

  const handleHumidityChange = (rawValue: number) => {
    onChange({
      ...conditions,
      moistureMode: 'hum',
      humidityPct: rawValue,
      dewPointC: Math.round(dewPointFromHumidity(conditions.tempC, rawValue)),
    });
  };

  const handleAltitudeChange = (rawValue: number) => {
    const altitudeM = isImperial
      ? Math.round(feetToMeters(rawValue))
      : rawValue;
    onChange({
      ...conditions,
      altitudeM,
    });
  };

  const formattedPct = formatPercent(slowdownPct, locale);
  const badgeText = isActive
    ? copy.slowerBadge.replace('{pct}', formattedPct)
    : copy.seaLevelBadge;

  return (
    <section
      id={drawerId}
      className={`cd-drawer cd-drawer--${variant}`}
      aria-label={copy.drawerTitle}
    >
      <div className="cd-top">
        <div className="cd-top-left">
          <h3 className="cd-title">{copy.drawerTitle}</h3>
          <div className="cd-seg" role="group" aria-label={copy.unitSystemAria}>
            <button
              type="button"
              className={`cd-seg-btn ${!isImperial ? 'is-active' : ''}`}
              aria-pressed={!isImperial}
              onClick={() => onUnitSystemChange('metric')}
            >
              {copy.metricUnits}
            </button>
            <button
              type="button"
              className={`cd-seg-btn ${isImperial ? 'is-active' : ''}`}
              aria-pressed={isImperial}
              onClick={() => onUnitSystemChange('imperial')}
            >
              {copy.imperialUnits}
            </button>
          </div>
          <span className={`cd-badge ${isActive ? 'is-active' : ''}`}>
            {badgeText}
          </span>
        </div>

        <button
          type="button"
          className="cd-reset"
          aria-label={copy.resetAria}
          disabled={atDefault}
          onClick={onReset}
        >
          {copy.reset}
        </button>
      </div>

      <div className="cd-grid">
        {/* Temperature */}
        <div className="cd-control">
          <div className="cd-control-head">
            <label className="cd-label" htmlFor={`${id}-temp`}>
              {copy.temperature}
            </label>
            <span className="cd-value">
              {displayTemp} {isImperial ? '°F' : '°C'}
            </span>
          </div>
          <input
            id={`${id}-temp`}
            className="cd-slider"
            type="range"
            min={tempMin}
            max={tempMax}
            step={1}
            value={displayTemp}
            onChange={(e) => handleTempChange(Number(e.target.value))}
          />
        </div>

        {/* Dew Point / Humidity */}
        <div className="cd-control">
          <div className="cd-control-head">
            <div className="cd-label-group">
              <label className="cd-label" htmlFor={`${id}-moisture`}>
                {conditions.moistureMode === 'dew'
                  ? copy.dewPoint
                  : copy.humidity}
              </label>
              <div
                className="cd-mini-seg"
                role="group"
                aria-label={copy.moistureModeAria}
              >
                <button
                  type="button"
                  className={`cd-mini-btn ${conditions.moistureMode === 'dew' ? 'is-active' : ''}`}
                  aria-pressed={conditions.moistureMode === 'dew'}
                  onClick={() => handleMoistureModeChange('dew')}
                >
                  {copy.dewPointShort}
                </button>
                <button
                  type="button"
                  className={`cd-mini-btn ${conditions.moistureMode === 'hum' ? 'is-active' : ''}`}
                  aria-pressed={conditions.moistureMode === 'hum'}
                  onClick={() => handleMoistureModeChange('hum')}
                >
                  {copy.humidity}
                </button>
              </div>
            </div>
            <span className="cd-value">
              {conditions.moistureMode === 'dew'
                ? `${displayDew} ${isImperial ? '°F' : '°C'}`
                : `${Math.round(conditions.humidityPct)}%`}
            </span>
          </div>
          {conditions.moistureMode === 'dew' ? (
            <input
              id={`${id}-moisture`}
              className="cd-slider"
              type="range"
              min={dewMin}
              max={dewMax}
              step={1}
              value={displayDew}
              onChange={(e) => handleDewChange(Number(e.target.value))}
            />
          ) : (
            <input
              id={`${id}-moisture`}
              className="cd-slider"
              type="range"
              min={MIN_HUMIDITY_PCT}
              max={MAX_HUMIDITY_PCT}
              step={1}
              value={Math.round(conditions.humidityPct)}
              onChange={(e) => handleHumidityChange(Number(e.target.value))}
            />
          )}
        </div>

        {/* Altitude */}
        <div className="cd-control">
          <div className="cd-control-head">
            <label className="cd-label" htmlFor={`${id}-alt`}>
              {copy.altitude}
            </label>
            <span className="cd-value">
              {displayAlt.toLocaleString(locale)} {isImperial ? 'ft' : 'm'}
            </span>
          </div>
          <input
            id={`${id}-alt`}
            className="cd-slider"
            type="range"
            min={altMin}
            max={altMax}
            step={altStep}
            value={displayAlt}
            onChange={(e) => handleAltitudeChange(Number(e.target.value))}
          />
        </div>
      </div>

      <style>{`
        .cd-drawer {
          background: var(--color-surface);
          transition: all var(--transition-fast);
        }
        .cd-drawer--card {
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          padding: var(--space-4) var(--space-5);
          margin-bottom: var(--space-4);
        }
        .cd-drawer--embedded {
          padding: var(--space-5) clamp(1.5rem, 3vw, 2.25rem);
          background: var(--snow);
        }
        .cd-top {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-3);
          margin-bottom: var(--space-4);
        }
        .cd-top-left {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-3);
        }
        .cd-title {
          font-family: var(--font-sans);
          font-size: var(--text-sm);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
          margin: 0;
          letter-spacing: 0;
        }
        .cd-seg {
          display: inline-flex;
          align-items: center;
          background: var(--mist);
          border-radius: 6px;
          padding: 2px;
        }
        .cd-seg-btn {
          padding: 2px 8px;
          font-family: inherit;
          font-size: 11px;
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          transition: all var(--transition-fast);
        }
        .cd-seg-btn:hover {
          color: var(--color-text-primary);
        }
        .cd-seg-btn.is-active {
          background: var(--paper);
          color: var(--ink);
          box-shadow: var(--shadow-sm);
        }
        .cd-badge {
          display: inline-flex;
          align-items: center;
          padding: 2px 10px;
          border-radius: var(--radius-full);
          font-size: 11px;
          font-weight: var(--font-semibold);
          background: var(--mist);
          color: var(--color-text-muted);
          border: 1px solid transparent;
        }
        .cd-badge.is-active {
          background: #fffbeb;
          border-color: #fde68a;
          color: #92400e;
        }
        .cd-reset {
          font-family: inherit;
          font-size: var(--text-xs);
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
          background: none;
          border: none;
          cursor: pointer;
          padding: 2px 4px;
          transition: color var(--transition-fast);
        }
        .cd-reset:hover:not(:disabled) {
          color: var(--color-text-primary);
        }
        .cd-reset:disabled {
          opacity: 0.4;
          cursor: default;
        }
        .cd-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: var(--space-5);
        }
        @media (max-width: 640px) {
          .cd-grid {
            grid-template-columns: 1fr;
            gap: var(--space-4);
          }
          .cd-drawer--card {
            padding: var(--space-4);
          }
        }
        .cd-control {
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
        }
        .cd-control-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--space-2);
          font-size: var(--text-xs);
        }
        .cd-label-group {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .cd-label {
          color: var(--color-text-muted);
          font-weight: var(--font-medium);
          white-space: nowrap;
        }
        .cd-mini-seg {
          display: inline-flex;
          align-items: center;
          background: var(--mist);
          border-radius: 4px;
          padding: 2px;
        }
        .cd-mini-btn {
          padding: 2px 6px;
          font-family: inherit;
          font-size: 10px;
          line-height: 1.1;
          font-weight: var(--font-medium);
          color: var(--color-text-muted);
          background: transparent;
          border: none;
          border-radius: 3px;
          cursor: pointer;
          transition: all var(--transition-fast);
          white-space: nowrap;
        }
        .cd-mini-btn:hover {
          color: var(--color-text-primary);
        }
        .cd-mini-btn.is-active {
          background: var(--paper);
          color: var(--ink);
          box-shadow: var(--shadow-sm);
        }
        .cd-value {
          font-family: var(--font-mono);
          font-weight: var(--font-semibold);
          color: var(--color-text-primary);
          white-space: nowrap;
        }
        input[type='range'].cd-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 4px;
          background: var(--glacier);
          border-radius: var(--radius-full);
          outline: none;
          margin: 4px 0;
          cursor: pointer;
        }
        input[type='range'].cd-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: var(--radius-full);
          background: var(--ink);
          border: 2px solid var(--paper);
          box-shadow: 0 1px 3px rgba(13, 34, 54, 0.25);
          cursor: pointer;
          transition: transform var(--transition-fast);
        }
        input[type='range'].cd-slider::-webkit-slider-thumb:hover {
          transform: scale(1.12);
        }
        input[type='range'].cd-slider::-moz-range-thumb {
          width: 14px;
          height: 14px;
          border-radius: var(--radius-full);
          background: var(--ink);
          border: 2px solid var(--paper);
          box-shadow: 0 1px 3px rgba(13, 34, 54, 0.25);
          cursor: pointer;
        }
        input[type='range'].cd-slider:focus-visible::-webkit-slider-thumb {
          box-shadow: 0 0 0 3px rgba(13, 34, 54, 0.2);
        }
      `}</style>
    </section>
  );
}
