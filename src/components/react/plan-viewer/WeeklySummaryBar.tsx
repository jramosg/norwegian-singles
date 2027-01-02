import { useTranslations } from '../../../i18n/ui';
import { formatVolumePercent } from '../../../lib/weekly-volume';
import type { Locale } from '../../../types';

export interface WeeklySummaryBarProps {
  locale: Locale;
  includesX?: boolean;
  subTPct: number;
  easyPct: number;
}

export function WeeklySummaryBar({
  locale,
  subTPct,
  includesX,
  easyPct,
}: WeeklySummaryBarProps) {
  const t = useTranslations(locale);
  const subTPctLabel = formatVolumePercent(subTPct, locale);
  const easyPctLabel = formatVolumePercent(easyPct, locale);
  const subTShareText = includesX
    ? `Sub-T + X ${subTPctLabel}%`
    : t('plan.summarySubTShare').replace('{percent}', subTPctLabel);
  const easyShareText = t('plan.summaryEasyShare').replace(
    '{percent}',
    easyPctLabel,
  );
  const summaryBarAriaLabel = `${includesX ? t('plan.quality') : t('plan.summaryBarAria')}: ${subTShareText}, ${easyShareText}`;

  return (
    <div className="pv-summary-bar-wrap">
      <div
        className="pv-summary-bar"
        role="img"
        aria-label={summaryBarAriaLabel}
      >
        {subTPct > 0 && (
          <div
            className="pv-summary-bar-subt"
            aria-hidden="true"
            style={{ flex: `${subTPct} 1 0%` }}
          />
        )}
        {easyPct > 0 && (
          <div
            className="pv-summary-bar-easy"
            aria-hidden="true"
            style={{ flex: `${easyPct} 1 0%` }}
          />
        )}
      </div>
      <div className="pv-summary-bar-labels">
        <span>{subTShareText}</span>
        <span>{easyShareText}</span>
      </div>
    </div>
  );
}
