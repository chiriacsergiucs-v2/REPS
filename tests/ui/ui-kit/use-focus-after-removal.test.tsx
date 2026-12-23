// useFocusAfterRemoval: when a deleted row takes the focused control with it, the neighbouring row's first control gets
// focus, else the fallback; focus held elsewhere is left alone.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { describe, expect, test } from 'vitest';
import { useFocusAfterRemoval } from '../../../apps/web/src/ui-kit/useFocusAfterRemoval.ts';

function List({ names, keep = false }: { names: string[]; keep?: boolean }): ReactElement {
  const [rows, setRows] = useState(names);
  const watch = useFocusAfterRemoval();
  return (
    <>
      <button type="button">altul</button>
      <ul>
        {rows.map((name) => (
          <li key={name}>
            <button
              type="button"
              onClick={(event) => {
                watch(event.currentTarget.closest('li'), () => screen.getByRole('heading'));
                if (keep) screen.getByRole('button', { name: 'altul' }).focus();
                setRows((all) => all.filter((n) => n !== name));
              }}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <h2 tabIndex={-1}>Lista</h2>
    </>
  );
}

const remove = async (name: string) => userEvent.setup().click(screen.getByRole('button', { name }));

describe('useFocusAfterRemoval', () => {
  test.each([
    ['b', 'c'],
    ['c', 'b'],
  ])('removing %s focuses %s', async (gone, next) => {
    render(<List names={['a', 'b', 'c']} />);
    await remove(gone);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: next }));
  });

  test('removing the only row focuses the fallback', async () => {
    render(<List names={['a']} />);
    await remove('a');
    expect(document.activeElement).toBe(screen.getByRole('heading'));
  });

  test('focus held elsewhere stays there', async () => {
    render(<List names={['a', 'b']} keep />);
    await remove('a');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'altul' }));
  });
});
