// strength web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-strength; the screens
// stay here (apps/web/src/domains/strength/ui). Other areas reach strength only through this file or widgets.ts (EN-3).
export * from '@reps/domain-strength';
export * from './ui/index.ts';
