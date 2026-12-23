// The last loaded food day per account and date, shown again offline (F-017 E2, G-028). In memory for the run only, and
// cleared when the session ends (D-452; web: platform/read-cache): it holds journal content.
import type { FoodDay } from '@reps/domain-food';

export const loadedDays = new Map<string, FoodDay>();
