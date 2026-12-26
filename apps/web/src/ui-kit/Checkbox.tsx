// CMP-017 Checkbox: 24 px box, the whole label row is the hit area (≥ 44 px).
import { useId, type ReactElement } from 'react';
import { FieldError } from './FieldError.tsx';

export interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange(v: boolean): void;
  hint?: string;
  error?: string;
  /** Sets aria-disabled and ignores changes, so focus stays while another action runs (as Button's). */
  locked?: boolean;
  /** Only where several checkboxes share the visible label: it starts with that label. */
  accessibleName?: string;
}

export function Checkbox({
  label,
  checked,
  onChange,
  hint,
  error,
  locked,
  accessibleName,
}: CheckboxProps): ReactElement {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label className="checkbox" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          aria-label={accessibleName}
          checked={checked}
          aria-disabled={locked || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(e) => {
            if (!locked) onChange(e.target.checked);
          }}
        />
        <span>{label}</span>
      </label>
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={errorId} message={error} /> : null}
    </div>
  );
}
