// strength web composition (ADR-032, Task 704b): the platform-neutral model and data come from @ritm/domain-strength; the screens
// stay here (apps/web/src/domains/strength/ui). Other areas reach strength only through this file (EN-3).
export * from '@ritm/domain-strength';
export * from './ui/index.ts';
