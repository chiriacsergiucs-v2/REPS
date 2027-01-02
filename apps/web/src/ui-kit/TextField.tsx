// CMP-011 TextField (the Reps design-system artifact): visible label above, 16 px input, hint and error linked by
// aria-describedby, aria-invalid on error. The textarea variant grows to 6 lines, then scrolls (CSS).
import { useId, type ReactElement, type Ref } from 'react';
import { FieldError } from './FieldError.tsx';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: 'text' | 'email' | 'date' | 'datetime-local' | 'time';
  multiline?: boolean;
  hint?: string;
  /** Already translated example of what the field takes; the label stays the name. */
  placeholder?: string;
  error?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric' | 'email' | 'decimal';
  /** A search field: the on-screen keyboard offers search. The role stays a textbox. */
  search?: boolean;
  /** The on-screen keyboard's capitalization (e.g. `characters` for invitation codes). */
  autoCapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters';
  readOnly?: boolean;
  spellCheck?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  /** The control itself, e.g. as a Dialog's `initialFocus` (autoFocus has no effect there). */
  inputRef?: Ref<HTMLInputElement & HTMLTextAreaElement>;
  id?: string;
  /** Text shown after the input (NumberField's unit). */
  suffix?: string;
  /** The accessible name, only where several fields share the visible label: it starts with that label. */
  accessibleName?: string;
  /** Marks the field invalid when its problem is written outside it; `describedBy` is the id of that text. */
  invalid?: boolean;
  describedBy?: string;
}

export function TextField(props: TextFieldProps): ReactElement {
  const { label, value, onChange, onBlur, type = 'text', multiline = false, hint, error, suffix } = props;
  const generated = useId();
  const id = props.id ?? generated;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const suffixId = `${id}-suffix`;
  const describedBy =
    [suffix ? suffixId : null, hint ? hintId : null, error ? errorId : null, props.describedBy]
      .filter(Boolean)
      .join(' ') || undefined;
  const invalid = Boolean(error) || props.invalid === true;
  const common = {
    id,
    ref: props.inputRef,
    value,
    placeholder: props.placeholder,
    onBlur,
    readOnly: props.readOnly,
    maxLength: props.maxLength,
    autoFocus: props.autoFocus,
    autoComplete: props.autoComplete,
    inputMode: props.search ? ('search' as const) : props.inputMode,
    enterKeyHint: props.search ? ('search' as const) : undefined,
    autoCapitalize: props.autoCapitalize,
    spellCheck: props.spellCheck,
    'aria-invalid': invalid ? true : undefined,
    'aria-label': props.accessibleName,
    'aria-describedby': describedBy,
    className: `field__input${invalid ? ' field__input--error' : ''}`,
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
          <span id={suffixId} className="field__suffix" aria-hidden="true">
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
