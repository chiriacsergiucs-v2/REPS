// Feature registry (ADR-015): the feature ids enabled in this build. The list is the owner's FLOW 10 scope approval
// (docs/flow-10/scope-manifest.json `selected`, 2026-12-09; F-091 and F-092 added 2026-12-14 and F-093, F-094, F-095, F-055, F-096 and F-097 added 2026-12-15, F-098 and F-054 added 2026-12-18, F-005 and F-015 added 2026-12-19, F-099 to F-124 added 2026-12-19 and F-125 to F-136 and F-052 added 2026-12-20 and F-009, F-040, F-072, F-137 and F-138 added 2026-12-21, change class C5). The build turns each id into a compile-time constant
// (`__FEATURE_F_nnn__`, vite.config.ts), so code behind a disabled feature is removed from the bundle (T-201).
// The one list for the web build and the native app. vite.config.ts reads it at build time: it imports nothing.
export const ELIGIBLE_FEATURES = [
  'F-001',
  'F-002',
  'F-003',
  'F-004',
  'F-005',
  'F-006',
  'F-007',
  'F-008',
  'F-009',
  'F-013',
  'F-014',
  'F-015',
  'F-017',
  'F-018',
  'F-019',
  'F-020',
  'F-021',
  'F-022',
  'F-023',
  'F-032',
  'F-033',
  'F-040',
  'F-045',
  'F-046',
  'F-048',
  'F-049',
  'F-051',
  'F-052',
  'F-054',
  'F-055',
  'F-056',
  'F-060',
  'F-067',
  'F-068',
  'F-069',
  'F-072',
  'F-073',
  'F-090',
  'F-091',
  'F-092',
  'F-093',
  'F-094',
  'F-095',
  'F-096',
  'F-097',
  'F-098',
  'F-099',
  'F-100',
  'F-101',
  'F-102',
  'F-103',
  'F-104',
  'F-105',
  'F-106',
  'F-107',
  'F-108',
  'F-109',
  'F-110',
  'F-111',
  'F-112',
  'F-113',
  'F-114',
  'F-115',
  'F-116',
  'F-117',
  'F-118',
  'F-119',
  'F-120',
  'F-121',
  'F-122',
  'F-123',
  'F-124',
  'F-125',
  'F-126',
  'F-127',
  'F-128',
  'F-129',
  'F-130',
  'F-131',
  'F-132',
  'F-133',
  'F-134',
  'F-135',
  'F-136',
  'F-137',
  'F-138',
  'F-039',
  'F-036',
  'F-038',
  'F-030',
  'F-012',
  // Friends and support groups (Epic 177, Tasks 403-406): owner added to scope 2026-12-26.
  'F-139',
  // Public trainer profile and offers (Epic 76, Tasks 497-499): owner added to scope 2026-12-30.
  'F-076',
  // Inquiries with accept or decline (Tasks 502-504): owner added to scope 2026-12-30.
  'F-078',
  // Menstrual cycle tracking (Tasks 361-365, ADR-058): owner added to scope 2026-12-30.
  'F-140',
  'F-141',
  // Trainer plans and trainer food templates (Tasks 1019-1021, 1032, 1033): owner added to scope 2026-12-30.
  'F-011',
  'F-044',
  // Stories sharing experiment and the per-recipient sharing overview (Tasks 1025, 1040): owner C5 of 2026-12-30.
  'F-026',
  'F-064',
  // Watercolor screens (owner 2027-01-01: switch on all five).
  'F-028',
  'F-031',
  'F-050',
  'F-057',
  'F-059',
  // Keep workout changes, starter routine links, moving an assigned workout, plan templates (owner 2027-01-02: build
  // Tasks 339, 340, 452, 1041, 1042 and 1045; all four are in docs/flow-10/scope-manifest.json).
  'F-058',
  'F-066',
  'F-074',
  'F-144',
] as const;

/**
 * Registered features the owner has not selected (docs/flow-02/feature-register.md, class conditional): known to the
 * build and defined as `false`, so the code behind them is absent from every build until the owner selects them and
 * the id moves to ELIGIBLE_FEATURES (Task 501, F-077 trainer search).
 */
export const NOT_SELECTED_FEATURES = ['F-077'] as const;

export type FeatureId = (typeof ELIGIBLE_FEATURES)[number] | (typeof NOT_SELECTED_FEATURES)[number];

/**
 * Built behind a constant but not selected by the owner yet (Tasks 237, 240; `docs/flow-10/scope-manifest.json` does not
 * list them): F-046 superset grouping and F-049 warm-up marking. They stay out of the build until the owner selects them
 * (D-728 owner selection, 7.2 item 7); selecting one is removing its id from this list together with the manifest update.
 */
export const AWAITING_SELECTION: ReadonlyArray<FeatureId> = ['F-046', 'F-049'];

/**
 * Selected into the scope but with no code behind them yet (owner answer of 2026-12-21, design critique: list them; this
 * revises the D-735 choice of 2026-12-20 that emptied the list). Each has an epic whose tasks are all `todo` and no code,
 * route or constant that names it (`planning/tasks.json`, checked 2026-12-21): F-122,
 * F-132, F-134, F-136 and F-138. Other selected features whose screens are drawn but not built (F-109, F-110, F-123, F-124, F-128, F-130, F-133, F-135) have at least one done task (a model, a migration or a part of the screen), so they stay out of this list. Listing a feature here keeps the registry true; its drawn screens in
 * `docs/ui-inventory/inventory.md` stay drawn, not built. F-106 left the list with its screens (Task 210), F-119 with the recipe link (Task 280), F-100 with the grade badge (Task 257), F-105 with the verified filter (Task 270), F-129 with the plan wizard (Task 322), F-127 with kitchen mode (Task 183). When a feature gets code, remove its id from this list in the
 * same pull request.
 */
export const NOT_BUILT_FEATURES: ReadonlyArray<FeatureId> = ['F-122', 'F-132', 'F-134', 'F-136', 'F-138'];

/** Enabled in this build: every selected feature that is built and not awaiting selection (the 27 of FLOW 10 plus the C5 additions that have code). */
export const ENABLED_FEATURES: ReadonlyArray<FeatureId> = ELIGIBLE_FEATURES.filter(
  (id) => !AWAITING_SELECTION.includes(id) && !NOT_BUILT_FEATURES.includes(id),
);
