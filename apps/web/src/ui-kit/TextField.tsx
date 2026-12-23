// CMP-011 TextField (the Reps design-system artifact): visible label above, 16 px input, hint and error linked by
// aria-describedby, aria-invalid on error. The textarea variant grows to 6 lines, then scrolls (CSS).
import { useId, type ReactElement } from 'react';
import { FieldError } from './FieldError.tsx';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: 'text' | 'email' | 'date' | 'datetime-local' | 'time';
  multiline?: boolean;
  hint?: string;
  error?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric' | 'email' | 'decimal';
  /** The on-screen keyboard's capitalization (e.g. `characters` for invitation codes). */
  autoCapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters';
  readOnly?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  id?: string;
  /** Text shown after the input (NumberField's unit). */
  suffix?: string;
}

export function TextField(props: TextFieldProps): ReactElement {
  const { label, value, onChange, onBlur, type = 'text', multiline = false, hint, error, suffix } = props;
  const generated = useId();
  const id = props.id ?? generated;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    value,
    onBlur,
    readOnly: props.readOnly,
    maxLength: props.maxLength,
    autoFocus: props.autoFocus,
    autoComplete: props.autoComplete,
    inputMode: props.inputMode,
    autoCapitalize: props.autoCapitalize,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: `field__input${error ? ' field__input--error' : ''}`,
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="field__row">
        {multiline ? (
          <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input {...common} type={type} onChange={(e) => onChange(e.target.value)} />
        )}
        {suffix ? (
          <span className="field__suffix" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={errorId} message={error} /> : null}
    </div>
  );
}
