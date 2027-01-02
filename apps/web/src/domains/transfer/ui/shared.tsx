// What every import screen gets from the shell, and the parts the five steps share: the step indicator, the common
// actions (Continuă, Înapoi, Anulează importul with its confirmation) and the text helpers. Every visible string goes
// through t() (QG-07, ADR-014). "Anulează importul" and "Înapoi" are not rendered while the import is sending or
// unconfirmed, because the import may already be committed (RV3-006).
import { useId, useState, type InputHTMLAttributes, type ReactElement, type ReactNode, type Ref } from 'react';
import { columnName } from '@reps/app-core/transfer';
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { Button, ConfirmDialog, HeroImage, Icon, useDocumentTitle } from '../../../ui-kit/index.ts';
import type { TransferData } from '@reps/domain-transfer/data';
import { resetWizard, type WizardState } from '@reps/domain-transfer';
import './transfer.css';

export { columnName };

/** In-app paths, built by src/app from its route constants (UI-D02). */
export interface TransferNav {
  file: string;
  columns: string;
  exercises: string;
  preview: string;
  result: string;
  account: string;
  workouts: string;
  href(path: string): string;
  go(path: string, options?: { replace?: boolean }): void;
}

/** Hands the file to the browser (a download link; no network request). */
export type SaveFile = (file: { fileName: string; text: string }) => void;

export interface TransferContext {
  data: TransferData;
  accountId: AccountId;
  online: boolean;
  zone: IanaZone;
  /** The clock (ADR-013); SCR-055 names the file by today's civil date. */
  now: () => Instant;
  nav: TransferNav;
}

export { pluralText } from '@reps/i18n';

const STEP_NAMES: ReadonlyArray<MessageKey> = [
  'import.stepName.1',
  'import.stepName.2',
  'import.stepName.3',
  'import.stepName.4',
  'import.stepName.5',
];

/** "Pasul n din 5" and the current step's name over a progress bar; the bar is the ordered step list, so each step
 * keeps its name and the current one `aria-current="step"`. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 | 4 | 5 }): ReactElement {
  return (
    <div className="import__steps">
      <p>{t('import.step', { n: String(step) })}</p>
      <ol>
        {STEP_NAMES.map((key, i) => (
          <li
            key={key}
            className={i < step ? 'import__step--reached' : undefined}
            aria-current={i + 1 === step ? 'step' : undefined}
          >
            <span className="visually-hidden">{t(key)}</span>
          </li>
        ))}
      </ol>
      <p className="import__step-name" aria-hidden="true">
        {t(STEP_NAMES[step - 1] as MessageKey)}
      </p>
    </div>
  );
}

export function WizardPage({
  step,
  heading,
  children,
}: {
  step: 1 | 2 | 3 | 4 | 5;
  heading?: string;
  children: ReactNode;
}): ReactElement {
  useDocumentTitle(t('import.title'));
  return (
    <section className="import">
      <div className="card import__intro">
        {step === 1 ? <HeroImage art="import-csv" variant="thumb" /> : null}
        <h1 tabIndex={-1} className="screen__title">
          {t('import.title')}
        </h1>
        <StepIndicator step={step} />
        {heading ? <h2 tabIndex={-1}>{heading}</h2> : null}
      </div>
      {children}
    </section>
  );
}

/** The drawn drop area. The file input covers all of it, unseen but focusable, and is named by the title. */
export function FilePicker({
  title,
  hint,
  inputRef,
  ...input
}: {
  title: string;
  hint?: string;
  inputRef?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id' | 'className'>): ReactElement {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="import__pick">
      <span className="import__badge">
        <Icon name="upload" size={24} />
      </span>
      <label htmlFor={id} className="import__pick-title">
        {title}
      </label>
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      <input
        {...input}
        ref={inputRef}
        id={id}
        type="file"
        className="import__file-input"
        aria-describedby={hint ? hintId : undefined}
      />
    </div>
  );
}

/** "Continuă", "Înapoi" and "Anulează importul" (screens.md › Import wizard, shared parts). */
export function WizardActions({
  ctx,
  state,
  back,
  onContinue,
  blockedReason,
  onBlockedPress,
  extra,
}: {
  ctx: TransferContext;
  state: WizardState;
  back: string | null;
  onContinue?: () => void;
  blockedReason?: string | undefined;
  onBlockedPress?: () => void;
  extra?: ReactNode;
}): ReactElement {
  const [confirming, setConfirming] = useState(false);
  const busy = state.phase !== 'editing';
  return (
    <div className="import__actions">
      {extra}
      {onContinue ? (
        <Button
          variant="primary"
          onPress={onContinue}
          {...(blockedReason === undefined ? {} : { blockedReason })}
          {...(onBlockedPress ? { onBlockedPress } : {})}
        >
          {t('action.continue')}
        </Button>
      ) : null}
      {busy ? null : (
        <>
          {back ? (
            <a className="link" href={ctx.nav.href(back)}>
              {t('action.back')}
            </a>
          ) : null}
          <Button variant="text" onPress={() => setConfirming(true)}>
            {t('import.cancel')}
          </Button>
        </>
      )}
      <ConfirmDialog
        open={confirming && !busy}
        title={t('import.cancel.title')}
        confirmLabel={t('import.cancel')}
        cancelLabel={t('import.cancel.keep')}
        tone="danger"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void ctx.data.discardImportDraft(ctx.accountId); // G-075: cancelling drops the same-device draft too
          resetWizard(ctx.accountId);
          ctx.nav.go(ctx.nav.account, { replace: true });
        }}
      />
    </div>
  );
}

/** The bytes of a chosen file (Blob.arrayBuffer where the browser has it, else FileReader). */
export async function readFileBytes(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('read'));
    reader.readAsArrayBuffer(file);
  });
}

/** The batch's file fingerprint: SHA-256 of the bytes, computed on the device (data-model.md §4.7). */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
