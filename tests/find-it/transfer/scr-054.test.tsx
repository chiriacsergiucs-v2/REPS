// SCR-054 Import 5/5 — result (screens.md; ui-tests.md §3) at 390 and 1280 px: the same file imported twice gives
// "Seturi importate: 0" and "Duplicate sărite: {n}" with n = row count (UIAC-SCR054-01, RV3-012). The second preview
// reads stale candidates (the first import lands after it), so the server re-check is what finds the duplicates
// (T-116).
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { resetWizard } from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { importLabel, renderTransfer, resetTransfer, toPreview } from './transfer-render.tsx';

afterEach(async () => {
  await resetTransfer();
});

const FILE = '03/04/2026;Genuflexiuni;60;kg;5\n03/04/2026;Genuflexiuni;60;kg;5\n05/04/2026;Fandări;20;kg;10\n';

describe.each(WIDTHS)('SCR-054 at %i px', (width) => {
  test('UIAC-SCR054-01 the same file imported twice: "Seturi importate: 0" and "Duplicate sărite: 3"', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const links = {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
      Fandări: t('import.exCreate', { label: 'Fandări' }),
    };
    const first = renderTransfer({ width, transfer });
    await toPreview(first.user, FILE, links);
    await first.user.click(await screen.findByRole('button', { name: importLabel(3) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expectHeadingOutline();
    expect(screen.getByText(t('import.doneSummary', { sets: '3', sessions: '2' }))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('import.seeWorkouts') })).toBeTruthy();

    cleanup();
    resetWizard();
    transfer.staleCandidates = true;
    const second = renderTransfer({ width, transfer });
    await toPreview(second.user, FILE, {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
      Fandări: t('import.exCreate', { label: 'Fandări' }),
    });
    await second.user.click(await screen.findByRole('button', { name: importLabel(3) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(screen.getByText(t('import.doneSummary', { sets: '0', sessions: '0' }))).toBeTruthy();
    expect(screen.getByText('Seturi importate: 0', { exact: false })).toBeTruthy();
    expect(screen.getByText(t('import.dupSkipped', { n: '3' }))).toBeTruthy();
    expect(transfer.storedSets).toBe(3);
  });
});
