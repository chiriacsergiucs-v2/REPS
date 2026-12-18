// CMP-015 ToastRegion and useToast (the Reps design-system artifact): one toast at a time in a polite live region; no timer
// (UI-D19, D-342). A toast is dismissed by the next show, by its action, or when `routeKey` changes; a success toast
// without an action also hides after the person's next action (a click or an input anywhere, the Reps design-system artifact).
// A toast shown with `afterNavigation` belongs to the screen the caller navigates to next: it survives that one route
// change (screens.md SCR-021: navigate with `replace` to SCR-022, then the toast; G-113).
import { createContext, useContext, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';

export interface Toast {
  id: string;
  text: string;
  tone: 'ok' | 'info';
  action?: { label: string; onPress: () => void };
}

export interface ShowOptions {
  /** The toast is for the screen the caller navigates to right after `show`: it survives that route change. */
  afterNavigation?: boolean;
}

type ToastApi = { show(toast: Omit<Toast, 'id'>, options?: ShowOptions): void; dismiss(id: string): void };
const ToastContext = createContext<{ api: ToastApi; current: Toast | null } | null>(null);

let counter = 0;

interface ToastState {
  toast: Toast | null;
  routeKey: string;
  /** The toast survives the next route change (and only that one). */
  carry: boolean;
}

export function ToastProvider({ routeKey, children }: { routeKey: string; children: ReactNode }): ReactElement {
  const [state, setState] = useState<ToastState>({ toast: null, routeKey, carry: false });
  // A route change dismisses the toast unless it was shown for the next screen (derived during render, no effect).
  const routeChanged = state.routeKey !== routeKey;
  const current = !routeChanged || state.carry ? state.toast : null;
  if (routeChanged) setState({ toast: current, routeKey, carry: false });
  const api = useMemo<ToastApi>(
    () => ({
      show: (toast, options) => {
        counter += 1;
        setState((s) => ({
          ...s,
          toast: { ...toast, id: `toast-${counter}` },
          carry: options?.afterNavigation === true,
        }));
      },
      dismiss: (id) => setState((s) => (s.toast?.id === id ? { ...s, toast: null, carry: false } : s)),
    }),
    [],
  );
  // A success toast without an action hides after the person's next action; an Undo toast stays (D-342). The listeners
  // are in the bubble phase on the document, so the app's own handlers run first: a dismissal re-render during the
  // capture phase would reset a controlled field to its old value before React reads the typed one.
  const passive = current !== null && !current.action ? current.id : null;
  useEffect(() => {
    if (passive === null) return;
    const hide = () => api.dismiss(passive);
    document.addEventListener('click', hide);
    document.addEventListener('input', hide);
    return () => {
      document.removeEventListener('click', hide);
      document.removeEventListener('input', hide);
    };
  }, [api, passive]);
  const value = useMemo(() => ({ api, current }), [api, current]);
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast needs a ToastProvider (programming fault)');
  return ctx.api;
}

export function ToastRegion(): ReactElement {
  const ctx = useContext(ToastContext);
  const toast = ctx?.current ?? null;
  return (
    <div className="toast-region" aria-live="polite" role="status">
      {toast ? (
        <div className={['toast', `toast--${toast.tone}`].join(' ')}>
          <span>{toast.text}</span>
          {toast.action ? (
            <button
              type="button"
              className="btn btn--text"
              onClick={() => {
                toast.action?.onPress();
                ctx?.api.dismiss(toast.id);
              }}
            >
              <span className="btn__label">{toast.action.label}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
