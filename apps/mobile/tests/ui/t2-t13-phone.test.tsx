// planning/test-gaps.md "UI audit T13", phone: the portion hint is help text, the export sections have their own
// headings, the compare table waits for two picks, a widget's retry is named after the widget, the start workout widget
// shows its error as a banner, and a screen has one solid button.
import { t, tFood, tJournal } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tWidgets } from '@reps/i18n/widgets';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { ReactElement } from 'react';
import { ports, resetFakes } from './catchup-food-mocks.ts';
import { strength } from './catchup-strength-mocks.tsx';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').expoRouter(),
  usePreventRemove: () => undefined,
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/files.ts', () => ({ pickCsvFile: jest.fn(), shareCsvFile: jest.fn() }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  ...jest.requireActual('./catchup-strength-mocks.tsx').transfer(),
}));
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { CLIENT_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';
import { CompareScreen } from '../../src/features/food/CompareScreen.tsx';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { RetryBlock } from '../../src/features/RetryBlock.tsx';
import { ExportScreen } from '../../src/features/transfer/export-screen.tsx';
import { WidgetContext } from '../../src/features/widget-context.ts';

const open = (ui: ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
/** The buttons drawn with a fill: a secondary or danger button has a transparent background. */
const solid = () =>
  screen
    .getAllByRole('button')
    .filter((button) => {
      const fill = StyleSheet.flatten(button.props.style)?.backgroundColor;
      return fill !== undefined && fill !== 'transparent';
    })
    .map((button) => button.props.accessibilityLabel);

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
});

describe('the portion field of a new entry', () => {
  it('says the same-state help under the field, not as a placeholder', async () => {
    await open(<FoodEntryScreen mode="label" date={null} />);
    const field = await screen.findByLabelText(t('food.form.portion'));
    expect(screen.getByText(t('food.form.sameState'))).toBeTruthy();
    expect(field.props.accessibilityHint).toContain(t('food.form.sameState'));
    expect(field.props.placeholder).toBeUndefined();
  });
});

describe('the export screen', () => {
  it('heads each section below the screen title, and keeps only the first export button solid', async () => {
    await open(<ExportScreen />);
    const food = await screen.findByRole('header', { name: tFood('exportFood.title') });
    const journal = screen.getByRole('header', { name: tJournal('exportJournal.title') });
    const [title] = screen.getAllByRole('header');
    const size = (node: { props: { style?: unknown } }) =>
      (StyleSheet.flatten(node.props.style as never) as { fontSize?: number }).fontSize as number;
    expect(size(food)).toBeLessThan(size(title as never));
    expect(size(journal)).toBe(size(food));
    expect(solid()).not.toContain(t('export.sendFood'));
    expect(solid()).not.toContain(t('export.sendJournal'));
    // The date fields are filled too; of the three export buttons only the screen's own one is.
    expect(solid()).toContain(t('export.send'));
  });
});

describe('the compare screen', () => {
  it('draws no table until two foods are picked and names the one picked', async () => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () =>
      ok([
        { id: 'f1', name: 'Iaurt', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '60' },
        { id: 'f2', name: 'Ovăz', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '380' },
      ]),
    );
    await open(<CompareScreen />);
    const table = () => screen.queryByText(tFoodMarks('food.compare.per100g'));
    const choose = async (button: 'food.compare.chooseFirst' | 'food.compare.chooseSecond', name: string) => {
      await fireEvent.press(await screen.findByRole('button', { name: tFoodMarks(button) }));
      await fireEvent.press(await screen.findByRole('button', { name }));
    };
    await screen.findByRole('button', { name: tFoodMarks('food.compare.chooseFirst') });
    expect(table()).toBeNull();
    await choose('food.compare.chooseFirst', 'Iaurt');
    expect(table()).toBeNull();
    expect(screen.getByText('Iaurt')).toBeTruthy();
    expect(solid()).toEqual([]);
    await choose('food.compare.chooseSecond', 'Ovăz');
    expect(table()).toBeTruthy();
  });
});

describe('dashboard widgets', () => {
  const action = (widget: string) => tWidgets('dashboard.action', { action: t('action.retry'), widget });
  const startView = () => CLIENT_HOME_VIEWS.workout_start?.render(undefined as never) as ReactElement;

  it("a failed widget retry is found by the widget's name", async () => {
    await open(
      <WidgetContext.Provider value={{ name: 'Apă', editing: false }}>
        <RetryBlock onRetry={jest.fn()} />
      </WidgetContext.Provider>,
    );
    expect(await screen.findByRole('button', { name: action('Apă') })).toBeTruthy();
  });

  it('outside a widget the retry keeps its own label', async () => {
    await open(<RetryBlock onRetry={jest.fn()} />);
    expect(await screen.findByRole('button', { name: t('action.retry') })).toBeTruthy();
  });

  it('a failed workout start is an error banner, and the start button is not solid', async () => {
    strength.loadDraft = jest.fn(async () => ok(null));
    strength.startDraft = jest.fn(async () => err({ kind: 'storage_unavailable' }));
    await open(startView());
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    const message = await screen.findByText(t('active.storageUnavailable'));
    let node = message.parent;
    while (node && node.props.accessibilityRole !== 'alert') node = node.parent;
    expect(node).not.toBeNull();
    expect(solid()).toEqual([]);
  });
});
