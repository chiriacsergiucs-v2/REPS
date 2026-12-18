// transfer web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-transfer; the screens
// stay here (apps/web/src/domains/transfer/ui). Other areas reach transfer only through this file (EN-3).
export * from '@reps/domain-transfer';
export * from './ui/index.ts';
