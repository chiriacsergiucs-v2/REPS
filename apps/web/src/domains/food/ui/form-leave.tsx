// What the energy-only and the label-entry screens share when the person leaves a form (A3-14): the back handler, the
// two leave dialogs (discard unsaved changes; leave while a save is unconfirmed) and the focus of the first blocked
// field. The screens keep their own drafts and pass what the handler needs.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { ConfirmDialog } from '../../../ui-kit/index.ts';
import { afterDialogClosed, dateOr, type FoodNav } from './shared.ts';

type Leave = 'discard' | 'unconfirmed' | null;

/** Back: asks first when a save is unconfirmed or the form has unsaved changes, else goes to the day. */
export function useFormLeave(options: {
  nav: FoodNav;
  /** The draft's journal date and today, for the day to return to. */
  journalDate: string;
  today: CivilDate;
  unconfirmed: boolean;
  dirty: boolean;
}): { back: () => void; dialogs: ReactElement } {
  const { nav, journalDate, today, unconfirmed, dirty } = options;
  const [leave, setLeave] = useState<Leave>(null);
  const parent = () => nav.day(dateOr(journalDate, today));
  const back = () => {
    if (unconfirmed) setLeave('unconfirmed');
    else if (dirty) setLeave('discard');
    else nav.back(parent());
  };
  const dialogs = (
    <>
      <ConfirmDialog
        open={leave === 'discard'}
        title={t('food.form.discard.title')}
        confirmLabel={t('food.form.discard')}
        cancelLabel={t('food.form.keepEditing')}
        tone="danger"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.back(parent()));
        }}
        onCancel={() => setLeave(null)}
      />
      <ConfirmDialog
        open={leave === 'unconfirmed'}
        title={t('food.form.leaveUnconfirmed')}
        confirmLabel={t('food.form.checkDay')}
        cancelLabel={t('food.form.stay')}
        tone="neutral"
        onConfirm={() => {
          setLeave(null);
          afterDialogClosed(() => nav.go(parent(), { replace: true }));
        }}
        onCancel={() => setLeave(null)}
      />
    </>
  );
  return { back, dialogs };
}

/** Moves focus to the input of a field wrapper: the roving-tabindex input first, else the first input. */
export function focusField(wrapper: HTMLElement | null | undefined): void {
  const target =
    wrapper?.querySelector<HTMLElement>('input[tabindex="0"]') ?? wrapper?.querySelector<HTMLElement>('input');
  target?.focus();
}
