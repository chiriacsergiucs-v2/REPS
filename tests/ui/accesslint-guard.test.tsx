// G-126: the AccessLint matcher can fail. A page with a known WCAG 2.2 A violation (an image with no text alternative)
// is rejected, and the same page with the alternative passes, so a green toBeAccessible() elsewhere means something.
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';

test('toBeAccessible rejects an image without alt text and accepts it with alt text', () => {
  const bad = render(<img src="/a.png" />);
  expect(() => expect(bad.container).toBeAccessible()).toThrow(/alt|image/i);
  bad.unmount();
  const good = render(<img src="/a.png" alt="Grafic de progres" />);
  expect(good.container).toBeAccessible();
});
