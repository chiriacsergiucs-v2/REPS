// The backend door and the command layer (ADR-032, Task 704): the one network door (EN-5) and the command layer over it.
// The tests that replace the door mock `@ritm/backend/backend`; the commands are `@ritm/backend/commands`.
export * from './backend.ts';
export * from './commands/index.ts';
