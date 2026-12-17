// What the screens need from the backend package, handed through the platform folder (ADR-032, Task 707): only
// src/platform imports @ritm/backend (EN-5). One operation id per intended action (C-PL-02, BR-019) and the build's
// minimum-version check (C-PL-05, D-450).
export { checkClientVersion, newOperationId } from '@ritm/backend';
