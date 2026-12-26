// Accessible names for row controls (WCAG 2.4.6): where several rows show the same control label, each control is named
// by that label plus its row, with an ordinal when rows are called the same.
import { t, uniqueNames } from '@reps/i18n';

export function repeatedNames(
  rows: ReadonlyArray<{ id: string; label: string; row: string }>,
): ReadonlyMap<string, string> {
  const names = uniqueNames(rows.map((r) => t('a11y.itemAction', { action: r.label, item: r.row })));
  return new Map(
    rows.flatMap((r, index) => {
      const name = names[index];
      return name && rows.filter((o) => o.label === r.label).length > 1 ? [[r.id, name] as const] : [];
    }),
  );
}
