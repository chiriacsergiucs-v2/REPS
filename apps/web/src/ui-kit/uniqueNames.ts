// The items' names for screen readers: a repeated name gets its ordinal, so no two buttons are called the same (the
// same rule as the mobile app's unique-names).
import { t } from '@reps/i18n';

export function uniqueNames(names: ReadonlyArray<string>): string[] {
  return names.map((name, index) =>
    names.indexOf(name) === names.lastIndexOf(name)
      ? name
      : t('a11y.ordinalItem', { item: name, n: String(names.slice(0, index + 1).filter((x) => x === name).length) }),
  );
}
