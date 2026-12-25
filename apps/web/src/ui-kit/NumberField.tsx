// CMP-014 NumberField: a text input with inputmode=decimal that accepts ',' or '.'; it never clamps or rewrites
// what is typed (ADR-012). Parsing is the container's job (`parseDecimalRo` in packages/shared/src/decimal.ts).
import type { ReactElement } from 'react';
import { TextField } from './TextField.tsx';

export interface NumberFieldProps {
  label: string;
  /** Raw text as typed. */
  value: string;
  onChange: (raw: string) => void;
  onBlur?: () => void;
  unitSuffix?: string;
  hint?: string;
  error?: string;
  integer?: boolean;
  id?: string;
  accessibleName?: string;
  invalid?: boolean;
  describedBy?: string;
}

export function NumberField({ integer = false, unitSuffix, ...rest }: NumberFieldProps): ReactElement {
  return (
    <TextField
      {...rest}
      {...(unitSuffix === undefined ? {} : { suffix: unitSuffix })}
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
    />
  );
}
