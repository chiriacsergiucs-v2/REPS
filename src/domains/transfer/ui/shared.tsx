// What every import screen gets from the shell, and the parts the five steps share: the step indicator, the common
// actions (Continuă, Înapoi, Anulează importul with its confirmation) and the text helpers. Every visible string goes
// through t() (QG-07, ADR-014). "Anulează importul" and "Înapoi" are not rendered while the import is sending or
// unconfirmed, because the import may already be committed (RV3-006).
import { useState, type ReactElement, type ReactNode } from 'react';
import { LOCALE, t, type MessageKey } from '../../../platform/i18n/index.ts';
import type { AccountId } from '../../../shared/ids.ts';
import type { IanaZone, Instant } from '../../../shared/time.ts';
import { Button, ConfirmDialog, Icon } from '../../../ui-kit/index.ts';
import type { TransferData } from '../data/index.ts';
import { resetWizard, useWizard, type WizardState } from './wizard.ts';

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

export interface TransferContext {
  data: TransferData;
  accountId: AccountId;
  online: boolean;
  zone: IanaZone;
  /** The clock (ADR-013); SCR-055 names the file by today's civil date. */
  now: () => Instant;
  nav: TransferNav;
}

const plurals = new Intl.PluralRules(LOCALE);
/** A register text with ` | `-separated one, few and other forms (RV3-012). */
export function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

const STEP_NAMES: ReadonlyArray<MessageKey> = [
  'import.stepName.1',
  'import.stepName.2',
  'import.stepName.3',
  'import.stepName.4',
  'import.stepName.5',
];

/** "Pasul n din 5" as text plus the ordered step list with `aria-current="step"`. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 | 4 | 5 }): ReactElement {
  return (
    <div className="import__steps">
      <p>{t('import.step', { n: String(step) })}</p>
      <ol>
        {STEP_NAMES.map((key, i) => (
          <li key={key} aria-current={i + 1 === step ? 'step' : undefined}>
            {t(key)}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The wizard page: the "Înapoi" control (design-system.md §8), the title, the step indicator and the content. `back` is
 * the previous step's path; the control is not rendered while the import is sending or unconfirmed (RV3-006).
 */
export function WizardPage({
  ctx,
  step,
  heading,
  back = null,
  children,
}: {
  ctx: TransferContext;
  step: 1 | 2 | 3 | 4 | 5;
  heading?: string;
  back?: string | null;
  children: ReactNode;
}): ReactElement {
  const state = useWizard(ctx.accountId);
  return (
    <section className="import">
      {back && state.phase === 'editing' ? (
        <a className="btn btn--text back" href={ctx.nav.href(back)}>
          <Icon name="chevron-left" />
          <span className="btn__label">{t('action.back')}</span>
        </a>
      ) : null}
      <h1 tabIndex={-1} className="screen__title">
        {t('import.title')}
      </h1>
      <StepIndicator step={step} />
      {heading ? <h2>{heading}</h2> : null}
      {children}
    </section>
  );
}

/** "Continuă" and "Anulează importul" (screens.md › Import wizard, shared parts); "Înapoi" is on the page (WizardPage). */
export function WizardActions({
  ctx,
  state,
  onContinue,
  blockedReason,
  onBlockedPress,
  extra,
}: {
  ctx: TransferContext;
  state: WizardState;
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

export const columnLabel = (index: number): string => t('import.columnN', { n: String(index + 1) });
/** A column as the mapping shows it: with the header's name when row 1 is a header (G-074), else its number. */
export const columnName = (index: number, header: ReadonlyArray<string> | null): string => {
  const name = header?.[index]?.trim();
  return name ? t('import.columnNamed', { n: String(index + 1), name }) : columnLabel(index);
};
