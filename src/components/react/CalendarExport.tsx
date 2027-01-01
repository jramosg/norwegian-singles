import { Suspense, lazy, useState } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Workout } from '../../lib/custom-workouts';
import type { Locale, TrainingPaces, Unit, UserInput } from '../../types';
import type { WeeklyPlan } from '../../lib/training-plans';
import './CalendarExport.css';

const CalendarExportOptions = lazy(() => import('./CalendarExportOptions'));

export type CalendarExportProps = (
  | {
      weekly: WeeklyPlan;
      standalone?: never;
      day?: never;
      setDay?: never;
      tab: string;
    }
  | {
      standalone: Workout;
      day: string;
      setDay: (value: string) => void;
      weekly?: never;
      tab?: never;
    }
) & {
  locale: Locale;
  paces: TrainingPaces;
  unit: Unit;
  input: UserInput;
  defaultOpen?: boolean;
  replacements?: import('../../lib/custom-workouts').Replacements;
  selectedWeek?: string;
};

export default function CalendarExport(props: CalendarExportProps) {
  const [open, setOpen] = useState(Boolean(props.defaultOpen));
  const t = useTranslations(props.locale);

  return (
    <details
      className="calendar-export"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" />
        </svg>
        <span>{t('export.button')}</span>
        {!props.standalone && (
          <span className="calendar-export-badge">
            {t('export.includesPaceRanges')}
          </span>
        )}
      </summary>
      {open && (
        <Suspense
          fallback={
            <div className="calendar-body" role="status" aria-live="polite">
              <p>{t('loading')}</p>
            </div>
          }
        >
          <CalendarExportOptions {...props} />
        </Suspense>
      )}
    </details>
  );
}
