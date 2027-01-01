// CMP-016 ChoiceGroup: a radiogroup with a visible legend; a segmented track or chips for short options, stacked radios
// otherwise.
// `value: null` selects nothing (D-301, BR-038). Arrow keys move and select (WAI-ARIA radio group pattern).
import { useId, useRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { FieldError } from './FieldError.tsx';
import { Icon } from './Icon.tsx';

export interface ChoiceGroupProps<V extends string> {
  legend: string;
  value: V | null;
  /** `preview`: a decorative picture of the option, inside its target (hidden from assistive technology). */
  options: ReadonlyArray<{ value: V; label: string; preview?: ReactNode }>;
  onChange: (v: V) => void;
  /** Every option is inert, e.g. while the choice is being saved. */
  disabled?: boolean;
  error?: string;
  /** The target of an error summary link. */
  id?: string;
  appearance?: 'segmented' | 'chips' | 'radios';
}

export function ChoiceGroup<V extends string>(props: ChoiceGroupProps<V>): ReactElement {
  const { legend, value, options, onChange, error, appearance = 'segmented' } = props;
  const name = useId();
  const errorId = `${name}-error`;
  const groupClass = ['choice', `choice--${appearance}`].join(' ');
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  };

  return (
    <fieldset
      id={props.id}
      className={groupClass}
      role="radiogroup"
      disabled={props.disabled}
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="field__label">{legend}</legend>
      <div className="choice__options">
        {options.map((option, index) => {
          const checked = option.value === value;
          // With nothing selected the first option takes Tab focus; otherwise the selected one does.
          const tabbable = checked || (value === null && index === 0);
          const optionClass = checked ? 'choice__option choice__option--on' : 'choice__option';
          return (
            <label key={option.value} className={optionClass}>
              <input
                ref={(el) => {
                  refs.current[index] = el;
                }}
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                tabIndex={tabbable ? 0 : -1}
                onChange={() => onChange(option.value)}
                onKeyDown={(event) => onKeyDown(event, index)}
              />
              {checked && appearance === 'segmented' ? <Icon name="check" /> : null}
              <span>{option.label}</span>
              {option.preview ? (
                <span className="choice__preview" aria-hidden="true">
                  {option.preview}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      {error ? <FieldError id={errorId} message={error} /> : null}
    </fieldset>
  );
}
