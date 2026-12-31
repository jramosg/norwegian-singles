import { useTranslations } from '../../../i18n/ui';
import { formatEstimatedDistance } from '../../../lib/weekly-volume';
import type { Locale, Unit } from '../../../types';

export interface SessionDistanceProps {
  distanceKm: number;
  unit: Unit;
  locale: Locale;
}

export default function SessionDistance({
  distanceKm,
  unit,
  locale,
}: SessionDistanceProps) {
  const t = useTranslations(locale);
  return (
    <span className="pv-session-distance">
      <span>{t('plan.summaryEstDistance')}</span>{' '}
      <strong>{formatEstimatedDistance(distanceKm, unit, locale)}</strong>
    </span>
  );
}
