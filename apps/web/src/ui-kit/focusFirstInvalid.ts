// After a refused submit the first invalid field inside `root` takes focus: the control itself, or for a marked group
// (radiogroup, fieldset) its roving-tabindex input, else its first input (as food's focusField does).
export function focusFirstInvalid(root: HTMLElement | null): void {
  const marked = root?.querySelector<HTMLElement>('[aria-invalid="true"]');
  if (marked) focusControl(marked);
}

export function focusControl(element: HTMLElement): void {
  const target = element.matches('input, textarea, select, button, a[href]')
    ? element
    : (element.querySelector<HTMLElement>('input[tabindex="0"]') ??
      element.querySelector<HTMLElement>('input, textarea, select'));
  target?.focus();
}
