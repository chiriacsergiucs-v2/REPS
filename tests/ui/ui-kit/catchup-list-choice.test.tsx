// UI audit B3, what was left: the account links are one list of link rows in the given order, with sign-out after them,
// and a chosen segment and a chosen chip carry the same check mark, never colour alone.
import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { AccountPanel } from '../../../apps/web/src/domains/identity/ui/AccountPanel.tsx';
import { Chip, ChoiceGroup } from '../../../apps/web/src/ui-kit/index.ts';

describe('account list rows', () => {
  test('each link is a row of one list, in order, and sign-out closes the screen', () => {
    render(
      <AccountPanel
        email="ana@example.test"
        links={[
          { to: '/a', labelKey: 'conn.title' },
          { to: '/b', labelKey: 'legal.about.title' },
        ]}
        onSignOut={() => undefined}
      />,
    );
    const nav = screen.getByRole('navigation', { name: t('account.title') });
    const rows = within(nav).getAllByRole('listitem');
    expect(rows.map((row) => within(row).getByRole('link').getAttribute('href'))).toEqual(['/a', '/b']);
    for (const row of rows) expect(within(row).getByRole('link').className).toBe('row__main');
    const out = screen.getByRole('button', { name: t('account.signOut') });
    expect(nav.compareDocumentPosition(out) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('one selected style', () => {
  test('only the chosen segment and the chosen chip carry a check', () => {
    render(
      <>
        <ChoiceGroup
          legend="Alege"
          value="a"
          options={[
            { value: 'a', label: 'Unu' },
            { value: 'b', label: 'Doi' },
          ]}
          onChange={() => undefined}
        />
        <Chip text="Trei" selected onPress={() => undefined} />
        <Chip text="Patru" selected={false} onPress={() => undefined} />
      </>,
    );
    const option = (name: string) => screen.getByRole('radio', { name }).closest('label') as HTMLElement;
    expect(option('Unu').querySelector('svg')).toBeTruthy();
    expect(option('Doi').querySelector('svg')).toBeNull();
    expect(screen.getByRole('button', { name: 'Trei' }).querySelector('.chip__check')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Patru' }).querySelector('.chip__check')).toBeNull();
  });

  test('the chip and the choice share the selected fill and border', () => {
    const block = (file: string, selector: string) => {
      const css = readFileSync(`apps/web/src/ui-kit/${file}`, 'utf8');
      const body = css.slice(css.indexOf(`${selector} {`)).split('}')[0] ?? '';
      return body
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => /^(background|border-color)/.test(line))
        .sort();
    };
    const chip = block('kit.css', '.chip--selected');
    expect(chip.length).toBeGreaterThan(0);
    expect(chip).toEqual(block('controls.css', '.choice__option--on'));
  });
});
