// CMP-216 Card (Task 754): the surface every dashboard widget and card-like screen block sits on. A `section` named by
// its title; the body is replaced by the loading, empty or error state; a disabled card is inert and says so.
import { useId, type ReactElement, type ReactNode } from 'react';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export interface CardProps {
  /** Already translated title; it names the section. */
  title?: string;
  headingLevel?: 2 | 3;
  state?: KitState;
  disabled?: boolean;
  /** Already translated reason shown when disabled. */
  disabledReason?: string;
  /** What sits at the end of the header (a link, a menu). */
  action?: ReactNode;
  children?: ReactNode;
}

export function Card({
  title,
  headingLevel = 2,
  state = READY,
  disabled = false,
  disabledReason,
  action,
  children,
}: CardProps): ReactElement {
  const titleId = useId();
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section
      className={['card', disabled ? 'card--disabled' : ''].filter(Boolean).join(' ')}
      aria-labelledby={title ? titleId : undefined}
      aria-disabled={disabled || undefined}
      aria-busy={state.kind === 'loading' || undefined}
    >
      {title || action ? (
        <div className="card__header">
          {title ? (
            <Heading id={titleId} className="card__title">
              {title}
            </Heading>
          ) : null}
          {action ?? null}
        </div>
      ) : null}
      <div className="card__body" inert={disabled || undefined}>
        {state.kind === 'ready' ? children : <KitStateView state={state} />}
      </div>
      {disabled && disabledReason ? <p className="card__reason">{disabledReason}</p> : null}
    </section>
  );
}
