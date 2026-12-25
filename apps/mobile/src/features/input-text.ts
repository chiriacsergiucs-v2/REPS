import type { Decimal } from '@reps/shared/decimal';

/** A stored decimal as editable text: comma decimal mark, no grouping, so it parses back exactly (D-352). */
export const inputText = (value: Decimal): string => value.replace('.', ',');
