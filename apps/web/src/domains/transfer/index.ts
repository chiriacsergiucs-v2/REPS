// transfer web composition (ADR-032, Task 704b): the platform-neutral model and data come from @ritm/domain-transfer; the screens
// stay here (apps/web/src/domains/transfer/ui). Other areas reach transfer only through this file (EN-3).
export * from '@ritm/domain-transfer';
export * from './ui/index.ts';
