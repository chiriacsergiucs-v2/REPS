// Outbound grocery list payload (Task 327, PT-624; PF-072): turns a grocery list into the minimal payload of item names
// and quantities and builds nothing until the client's explicit confirmation is present. No provider is called (a
// provider is only ever reached through a server function, Question 56), no personal data other than the item list is
// included, and item names are never written to a log (QG-05): this module logs nothing. Pure: imports only the kernel.
import { err, ok, type Result } from '@reps/shared/result';

export type GroceryItem = { name: string; quantity: string };

/** The only fields that leave the device. */
export type GroceryPayloadItem = { name: string; quantity: string };
export type GroceryPayload = { items: GroceryPayloadItem[] };

/** `confirmed: true` is the client's explicit confirmation; anything else builds nothing. */
export type GroceryConfirmation = { confirmed: true };

export type GroceryPayloadError = { kind: 'not_confirmed' } | { kind: 'invalid'; field: 'items'; code: 'required' };

export function buildGroceryPayload(
  items: readonly GroceryItem[],
  confirmation: GroceryConfirmation | null | undefined,
): Result<GroceryPayload, GroceryPayloadError> {
  if (!confirmation || confirmation.confirmed !== true) return err({ kind: 'not_confirmed' });
  if (items.length === 0) return err({ kind: 'invalid', field: 'items', code: 'required' });
  return ok({ items: items.map((item) => ({ name: item.name, quantity: item.quantity })) });
}
