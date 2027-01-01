// Grocery list adapter (Task 166, PT-227; F-118; C-FO-90 `food_save_grocery_list`, C-FO-91 `food_check_grocery_item`,
// C-FO-92 `food_build_grocery_list`, C-FO-93 read): one command each through `runCommand` (C-PL-01) and the owner's one
// list under row-level security. The caller holds the operation id and passes the same one on a retry, so the server
// answers the first result and writes once (ADR-010). Imports only the backend door and the kernel (EN-3).
import { query, readError, retryCommand, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { GroceryBuild, GroceryError, GroceryItem, GroceryList, GrocerySave } from '../model/grocery.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_grocery_list';
const CHECK: CommandName = 'food_check_grocery_item';
const BUILD: CommandName = 'food_build_grocery_list';

type GroceryResult = Promise<Result<GroceryList, CommandError<GroceryError>>>;

export interface FoodGrocery {
  /** The owner's list; null before the first command. */
  readList(input: { accountId: AccountId }): Promise<Result<GroceryList | null, ReadError>>;
  /** C-FO-90. */
  saveList(input: GrocerySave, opts: CommandOptions): GroceryResult;
  /** C-FO-91: sets the mark, never toggles it. */
  checkItem(input: { itemId: Uuid; checked: boolean }, opts: CommandOptions): GroceryResult;
  /** C-FO-97: the whole list, for good; also after a consent withdrawal (ADR-049). */
  deleteList(opts: CommandOptions): Promise<Result<{ removed: number }, CommandError<GroceryError>>>;
  /** C-FO-92: fills an empty list from recipes, diary days or a plan. */
  buildList(input: GroceryBuild, opts: CommandOptions): GroceryResult;
}

type StoredItem = Omit<GroceryItem, 'quantity'> & { quantity: string; position?: number };
type Stored = Omit<GroceryList, 'items'> & { items: StoredItem[] };

const COLUMNS =
  'id,clientId:client_id,createdAt:created_at,updatedAt:updated_at,revision,items:food_grocery_items(id,position,label,quantity:quantity::text,unit,checked,recipeId:source_recipe_id)';

/** Items in the order added (a command answers them in it, without a position), quantities canonical. */
const toList = (row: Stored): GroceryList => ({
  ...row,
  items: [...row.items]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map(({ id, label, quantity, unit, checked, recipeId }) => ({
      id,
      label,
      quantity: canonical(quantity) as Decimal,
      unit,
      checked,
      recipeId,
    })),
  revision: Number(row.revision),
});

async function command(name: CommandName, args: Record<string, unknown>, opts: CommandOptions): GroceryResult {
  const done = await runCommand<GroceryList, GroceryError>(name, args, opts);
  return done.ok ? ok(toList(done.value as unknown as Stored)) : done;
}

export const foodGrocery: FoodGrocery = {
  // Never stored for the next launch: a late resend would delete a list made since (QG-15).
  deleteList: (opts) =>
    retryCommand<{ removed: number }, GroceryError>('food_delete_grocery_list', {}, opts.operationId),
  async readList({ accountId }) {
    const rows = await query<Stored>('food_grocery_lists', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    const own = rows.value.find((row) => row.clientId === accountId);
    return ok(own ? toList(own) : null);
  },
  saveList: (input, opts) => command(SAVE, { p_list: input }, opts),
  checkItem: (input, opts) => command(CHECK, { p_input: input }, opts),
  buildList: (input, opts) => command(BUILD, { p_input: input }, opts),
};
