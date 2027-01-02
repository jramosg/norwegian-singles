import { useId } from 'react';
import { useTranslations } from '../../i18n/ui';
import type { Locale, PaceModel } from '../../types';

export default function PaceModelField({
  locale,
  value,
  doubleThreshold = false,
  onChange,
}: {
  locale: Locale;
  value: PaceModel;
  doubleThreshold?: boolean;
  onChange: (model: PaceModel) => void;
}) {
  const id = useId();
  const t = useTranslations(locale);
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {t('paceModel.label')}
      </label>
      <select
        className="form-select"
        id={id}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) =>
          onChange(event.target.value === 'bakken' ? 'bakken' : 'nsm')
        }
      >
        {doubleThreshold ? (
          <>
            <option value="bakken">{t('paceModel.bakkenDoubles')}</option>
            <option value="nsm">{t('paceModel.nsmDoubles')}</option>
          </>
        ) : (
          <>
            <option value="nsm">{t('paceModel.nsm')}</option>
            <option value="bakken">{t('paceModel.bakken')}</option>
          </>
        )}
      </select>
      <p className="form-hint" id={`${id}-hint`}>
        {t(doubleThreshold ? 'paceModel.doublesHint' : 'paceModel.hint')}
      </p>
    </div>
  );
}
