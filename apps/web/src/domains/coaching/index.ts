// coaching public surface (contracts.md §4; F-022, F-068, F-069, F-090). Other areas reach coaching only through this
// file (EN-3).
export type {
  CoachingError,
  ComparisonSets,
  PreparationNote,
  SessionComment,
  SessionNote,
  UnreadNoteCount,
} from './model/index.ts';
export { commentAudience, selectComparisonSets, sendableText } from './model/index.ts';
export { coachingData, type CoachingData } from './data/index.ts';
export * from './ui/index.ts';
