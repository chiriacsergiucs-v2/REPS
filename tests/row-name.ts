// A repeated row control is named "{action}: {item}" (a11y.itemAction); this matches it by its action.
import { t, type MessageKey } from '@reps/i18n';

export const rowName = (key: MessageKey): RegExp => new RegExp(`^${(t as (k: MessageKey) => string)(key)}(: |$)`);
