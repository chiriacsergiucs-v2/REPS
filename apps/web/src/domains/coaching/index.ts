// coaching web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-coaching; the screens
// stay here (apps/web/src/domains/coaching/ui). Other areas reach coaching only through this file or widgets.ts (EN-3).
export * from '@reps/domain-coaching';
export * from './ui/index.ts';
