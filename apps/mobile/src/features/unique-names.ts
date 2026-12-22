import { t } from '@reps/i18n';

/** The items' names for screen readers: a repeated name gets its ordinal, so no two buttons are called the same. */
export function uniqueNames(names: readonly string[]): string[] {
  return names.map((name, index) =>
    names.indexOf(name) === names.lastIndexOf(name)
      ? name
      : t('a11y.ordinalItem', { item: name, n: String(names.slice(0, index + 1).filter((x) => x === name).length) }),
  );
}
