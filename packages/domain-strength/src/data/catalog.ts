// Shared exercise catalog reads (Task 932; F-007 Exercise library): at most 20 matches of the typed text, over
// `strength_search_exercise_catalog`, and one exercise with its illustrations, over `strength_get_catalog_exercise`. The catalog is read-only reference data; an own exercise is made from a name
// through `createExercise` (C-ST-02).
import { webpDataUri } from '@reps/shared/data-uri';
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

export type CatalogExerciseImage = {
  /** The WebP file (at most 512 px). */
  base64: string;
  licence: string;
  attribution: string;
  sourceUrl: string;
};

export type CatalogExerciseDetail = Required<CatalogExercise> & {
  source: 'open_exercise_atlas' | 'movekit' | 'free_exercise_db';
  secondaryMuscles: string[];
  category: string | null;
  difficulty: string | null;
  mechanic: string | null;
  force: string | null;
  /** Romanian steps; empty when the source has none. */
  instructions: string[];
  /** False while the text is a machine translation nobody checked. */
  instructionsReviewed: boolean;
  images: CatalogExerciseImage[];
};

/** C-ST-52: null when the catalog has no such row. */
export const getCatalogExercise = (id: Uuid): Promise<Result<CatalogExerciseDetail | null, ReadError>> =>
  read<CatalogExerciseDetail | null>('strength_get_catalog_exercise', { p_id: id });

export const catalogImageUri = (image: CatalogExerciseImage): string => webpDataUri(image.base64);
