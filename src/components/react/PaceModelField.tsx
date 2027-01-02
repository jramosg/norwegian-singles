import { useId } from 'react';
import type { PaceModelCopy } from '../../i18n/island-copy-client';
import type { PaceModel } from '../../types';

export default function PaceModelField({
  copy,
  value,
  onChange,
}: {
  copy: PaceModelCopy;
  value: PaceModel;
  onChange: (model: PaceModel) => void;
}) {
  const id = useId();
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {copy.label}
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
        <option value="nsm">{copy.nsm}</option>
        <option value="bakken">{copy.bakken}</option>
      </select>
      <p className="form-hint" id={`${id}-hint`}>
        {copy.hint}
      </p>
    </div>
  );
}
