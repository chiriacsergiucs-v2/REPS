// health web composition (ADR-032, ADR-058): the platform-neutral model and data come from @reps/domain-health; screens
// stay here (apps/web/src/domains/health/ui). Other areas reach health only through this file (EN-3).
export * from '@reps/domain-health';
export { CycleScreen, TrainerCycleSection, type CycleTrainer } from './ui/index.ts';
