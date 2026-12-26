// Romanian coach content as compiled data (Task 474). The list is empty: no item ships without an owner-approved text.
// Fixed labels around an item go through t(); the item's own title and body are the approved Romanian data.
import { err, ok, type Result } from '@reps/shared/result';
import { parseCivilDate } from '@reps/shared/time';

export interface CoachContentItem {
  id: string;
  title: string;
  body: string;
  /** The day the owner approved this exact text, as YYYY-MM-DD. */
  approvedOn: string;
}

export interface CoachContentError {
  code: 'invalid_field' | 'duplicate_id';
  index: number;
  field: keyof CoachContentItem;
}

/** Refuses the first bad item; nothing is trimmed or repaired (ADR-012). */
export function validateCoachContent(
  items: readonly CoachContentItem[],
): Result<readonly CoachContentItem[], CoachContentError> {
  const ids = new Set<string>();
  for (const [index, item] of items.entries()) {
    for (const field of ['id', 'title', 'body'] as const) {
      if (item[field] === '' || item[field] !== item[field].trim()) return err({ code: 'invalid_field', index, field });
    }
    if (!parseCivilDate(item.approvedOn).ok) return err({ code: 'invalid_field', index, field: 'approvedOn' });
    if (ids.has(item.id)) return err({ code: 'duplicate_id', index, field: 'id' });
    ids.add(item.id);
  }
  return ok(items);
}

export const COACH_CONTENT: readonly CoachContentItem[] = [];
