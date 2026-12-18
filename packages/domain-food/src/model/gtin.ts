// Code check digit (Task 289, PT-541; PF-112 Manual code for a personal food): validates a typed product code before it
// is attached to a personal food. The accepted formats are the GS1 trade item numbers of 8, 12, 13 and 14 digits (GTIN-8,
// UPC-A, EAN-13, GTIN-14) with the GS1 mod-10 check digit; the owner's confirmation of the formats is still open
// (Task 289 history, [VERIFY]). A wrong length, a character that is not an ASCII digit or a wrong check digit is a typed
// error (QG-15); the text is never trimmed, padded, coerced or truncated, so " 4006381333931" is `not_digits`. No storage,
// no screen, no catalog lookup. Pure: imports only the kernel (EN-4).
import { err, ok, type Result } from '@reps/shared/result';

export const GTIN_LENGTHS = [8, 12, 13, 14] as const;

export type CodeError = {
  kind: 'invalid';
  field: 'code';
  code: 'not_digits' | 'bad_length' | 'bad_check_digit';
};

/** The check digit for the digits before it: weights 3, 1, 3, ... from the digit next to the check digit. */
function checkDigitOf(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const digit = body.charCodeAt(body.length - 1 - i) - 48;
    sum += i % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

/** Returns the code unchanged when it is a valid GTIN, else the first problem: characters, then length, then check digit. */
export function validateCode(code: string): Result<string, CodeError> {
  if (!/^[0-9]+$/.test(code)) return err({ kind: 'invalid', field: 'code', code: 'not_digits' });
  if (!(GTIN_LENGTHS as readonly number[]).includes(code.length)) {
    return err({ kind: 'invalid', field: 'code', code: 'bad_length' });
  }
  const body = code.slice(0, -1);
  if (checkDigitOf(body) !== code.charCodeAt(code.length - 1) - 48) {
    return err({ kind: 'invalid', field: 'code', code: 'bad_check_digit' });
  }
  return ok(code);
}
