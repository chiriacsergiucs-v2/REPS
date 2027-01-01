// SCR-055 Export workouts, CSV (screens.md; ui-tests.md §3; WP-061) at 390 and 1280 px: the scope and "leaves Reps"
// notice before the download, the empty state and the offline block; the provisional CSV format (OPEN-312, G-037).
// The transfer fake reads the strength fake's sessions, as transfer_export_workouts reads the strength tables (G-038).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { SaveFile } from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';
import '../modules/transfer.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

describe.each(WIDTHS)('SCR-055 at %i px', (width) => {
  test('UIAC-SCR055-01 T-156 the scope and the "leaves Reps" notice come before the download; one row per set', async () => {
    const strength = fakeStrength();
    const transfer = fakeTransfer(strength);
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '37.5', unit: 'kg', reps: 8 },
        { exercise: row, load: '100', unit: 'lb', reps: 5 },
      ],
    });
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength,
      data: { transfer },
      save: (file) => files.push(file),
    });
    expect(await screen.findByText(t('export.scope'))).toBeTruthy();
    expect(screen.getByText(t('export.leaves'))).toBeTruthy();
    expectHeadingOutline();
    await user.click(screen.getByRole('button', { name: t('export.download') }));
    await waitFor(() => expect(files).toHaveLength(1));
    expect(await screen.findByText(t('export.downloaded'))).toBeTruthy();
    expect(files[0]?.fileName).toBe('reps-antrenamente-2026-12-08.csv');
    const lines = files[0]?.text.split('\r\n').filter(Boolean) ?? [];
    expect(lines).toHaveLength(3);
    expect(lines[1]).toMatch(/,2026-12-07,Ramat cu bara,1,37\.5,kg,8$/);
    expect(lines[2]).toMatch(/,2026-12-07,Ramat cu bara,2,100,lb,5$/);
    expect(transfer.exportCalls).toBe(1);
  });

  test('UIAC-SCR055-02 no confirmed session: the download answers "Niciun antrenament de exportat" and the button goes', async () => {
    const strength = fakeStrength();
    const transfer = fakeTransfer(strength);
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    await user.click(await screen.findByRole('button', { name: t('export.download') }));
    expect(await screen.findByText(t('export.none'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('export.download') })).toBeNull();
    // The pressed button is gone: the message that replaced it holds the focus.
    expect(document.activeElement?.textContent).toBe(t('export.none'));
    expect(transfer.exportCalls).toBe(1);
  });

  test('offline the download explains that export needs a connection', async () => {
    setOnline(false);
    const strength = fakeStrength();
    const transfer = fakeTransfer(strength);
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    const button = await screen.findByRole('button', { name: t('export.download') });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await user.click(button);
    expect(transfer.exportCalls).toBe(0);
  });
});
