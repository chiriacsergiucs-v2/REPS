// CMP-018 FieldError and ErrorSummary (the Reps design-system artifact): an error under its field, and a summary on submit that
// lists the problems as links to the fields (role=alert).
import type { ReactElement } from 'react';
import { focusControl } from './focusFirstInvalid.ts';
import { Icon } from './Icon.tsx';

export function FieldError({ id, message }: { id: string; message: string }): ReactElement {
  return (
    <p id={id} className="field__error">
      <Icon name="alert" />
      <span>{message}</span>
    </p>
  );
}

export interface ErrorSummaryProps {
  problems: ReadonlyArray<{ fieldId: string; message: string }>;
}

export function ErrorSummary({ problems }: ErrorSummaryProps): ReactElement | null {
  if (problems.length === 0) return null;
  return (
    <div role="alert" className="error-summary">
      <ul>
        {problems.map((p) => (
          <li key={p.fieldId}>
            <a
              href={'#'.concat(p.fieldId)}
              onClick={(event) => {
                event.preventDefault();
                const target = document.getElementById(p.fieldId);
                if (target) focusControl(target);
              }}
            >
              {p.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
