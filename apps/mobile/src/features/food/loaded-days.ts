// The last loaded day per account and date stays visible offline (F-017 E2, G-028); in memory only, and cleared when the
// session ends (D-452), so the next person on this phone never gets it.
import type { FoodDay } from '@reps/domain-food';

export const loadedDays = new Map<string, FoodDay>();
