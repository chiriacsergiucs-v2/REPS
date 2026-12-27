// Shared exercise catalog read (Task 932; F-007 Exercise library): at most 20 matches of the typed text, over
// `strength_search_exercise_catalog`. The catalog is read-only reference data; an own exercise is made from a name
// through `createExercise` (C-ST-02).
import type { Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { read, type ReadError } from './server.ts';

export type CatalogExercise = {
  id: Uuid;
  name: string;
  /** Equipment codes of the source, e.g. `barbell`. */
  equipment: string[];
  /** Primary muscle codes; absent on an older server. */
  muscles?: string[];
};

export const searchExerciseCatalog = (query: string): Promise<Result<CatalogExercise[], ReadError>> =>
  read<CatalogExercise[]>('strength_search_exercise_catalog', { p_query: query });
