// Component tests of the overlays (components.md CMP-012, CMP-013, CMP-015, CMP-026).
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import {
  ConfirmDialog,
  Dialog,
  MenuButton,
  ToastProvider,
  ToastRegion,
  useToast,
} from '../../../apps/web/src/ui-kit/index.ts';

function DialogHost({ dirty = false, onDiscardRequest }: { dirty?: boolean; onDiscardRequest?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Deschide
      </button>
      <Dialog
        title="Plăci pe fiecare parte"
        open={open}
        onClose={() => setOpen(false)}
        dirty={dirty}
        {...(onDiscardRequest ? { onDiscardRequest } : {})}
      >
        <label>
          Greutate
          <input />
        </label>
      </Dialog>
    </>
  );
}

describe('CMP-012 Dialog', () => {
  test('focus moves inside, Tab is trapped, Escape closes and focus returns to the opener', async () => {
    render(<DialogHost />);
    const opener = screen.getByRole('button', { name: 'Deschide' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Plăci pe fiecare parte' });
    const close = screen.getByRole('button', { name: t('action.close') });
    expect(document.activeElement).toBe(close);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByLabelText('Greutate'));
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
    expect(dialog.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  test('opening pushes one history entry and the system Back closes the dialog (UI-D04)', async () => {
    render(<DialogHost />);
    await userEvent.click(screen.getByRole('button', { name: 'Deschide' }));
    expect(window.history.state).toMatchObject({ ritmDialog: true });
    act(() => window.history.back()); // a real step below the dialog's own entry
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('a dialog opened above a dirty one closes without asking the one below to close (G-051)', async () => {
    const onDiscardRequest = vi.fn();
    function Nested() {
      const [outer, setOuter] = useState(false);
      const [inner, setInner] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOuter(true)}>
            Deschide
          </button>
          <Dialog title="Nota" open={outer} onClose={() => setOuter(false)} dirty onDiscardRequest={onDiscardRequest}>
            <button type="button" onClick={() => setInner(true)}>
              Renunț
            </button>
          </Dialog>
          <Dialog title="Sigur" open={inner} onClose={() => setInner(false)}>
            <p>?</p>
          </Dialog>
        </>
      );
    }
    render(<Nested />);
    await userEvent.click(screen.getByRole('button', { name: 'Deschide' }));
    await userEvent.click(screen.getByRole('button', { name: 'Renunț' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Sigur' })).getByRole('button', { name: t('action.close') }),
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(onDiscardRequest).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Nota' })).toBeTruthy();
  });

  test('a dirty dialog asks before closing', async () => {
    const onDiscardRequest = vi.fn();
    render(<DialogHost dirty onDiscardRequest={onDiscardRequest} />);
    await userEvent.click(screen.getByRole('button', { name: 'Deschide' }));
    await userEvent.click(screen.getByRole('button', { name: t('action.close') }));
    expect(onDiscardRequest).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

describe('CMP-013 ConfirmDialog', () => {
  test('an alertdialog focused on the safe button; Escape cancels; confirm fires', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        open
        title="Ștergi intrarea?"
        confirmLabel="Șterge"
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole('alertdialog', { name: 'Ștergi intrarea?' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t('action.cancel') }));
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Șterge' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    rerender(
      <ConfirmDialog
        open={false}
        title="x"
        confirmLabel="y"
        cancelLabel="z"
        tone="neutral"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('CMP-015 ToastRegion and useToast', () => {
  function Trigger() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() =>
          toast.show({ text: 'Intrare ștearsă', tone: 'ok', action: { label: 'Anulează ștergerea', onPress: undo } })
        }
      >
        Șterge
      </button>
    );
  }
  const undo = vi.fn();

  test('the Undo action fires and dismisses; a route change dismisses; one toast at a time', async () => {
    const { rerender } = render(
      <ToastProvider routeKey="/mancare">
        <Trigger />
        <ToastRegion />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Șterge' }));
    await userEvent.click(screen.getByRole('button', { name: 'Șterge' }));
    expect(screen.getAllByText('Intrare ștearsă')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Anulează ștergerea' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Intrare ștearsă')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Șterge' }));
    expect(screen.getByRole('status').textContent).toContain('Intrare ștearsă');
    rerender(
      <ToastProvider routeKey="/jurnal">
        <Trigger />
        <ToastRegion />
      </ToastProvider>,
    );
    expect(screen.queryByText('Intrare ștearsă')).toBeNull();
  });
});

describe('CMP-026 MenuButton', () => {
  test('keyboard menu pattern: open on ArrowDown, move, Escape returns focus', async () => {
    const edit = vi.fn();
    const remove = vi.fn();
    render(
      <MenuButton
        label="Opțiuni pentru Iaurt"
        items={[
          { label: 'Editează', onSelect: edit },
          { label: 'Șterge', onSelect: remove, tone: 'danger' },
        ]}
      />,
    );
    const button = screen.getByRole('button', { name: 'Opțiuni pentru Iaurt' });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    button.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Editează' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Șterge' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Șterge' }));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(edit).not.toHaveBeenCalled();
  });
});
