// T-201 (QG-18, ADR-015): features not enabled in apps/web/src/app/features.ts are absent from the build; route chunk sizes are
// reported (report only: no size budget until FLOW 13 measures a baseline).
import { describe, expect, test } from 'vitest';
import {
  AWAITING_SELECTION,
  ELIGIBLE_FEATURES,
  ENABLED_FEATURES,
  NOT_BUILT_FEATURES,
  type FeatureId,
} from '../../apps/web/src/app/features.ts';
import { buildApp, scripts as allScripts, type Built } from './build.ts';

// Code that exists today behind a feature constant, and a string only that code carries (navigation.md §1).
const MARKERS: Partial<Record<FeatureId, string>> = {
  'F-017': '/mancare',
  'F-018': '/antrenamente',
  'F-091': 'food-water-title',
  'F-092': 'food-fasting-title',
  'F-093': 'food-goals-title',
  'F-094': 'food__nutrients',
  'F-095': 'food-targets-title',
  'F-106': 'food-meal-targets-title',
  'F-055': 'strength__estimate',
  'F-096': 'strength__records',
  'F-097': 'strength__progress',
  'F-046': 'strength__superset',
  'F-049': 'strength__warmup',
  'F-054': 'strength__reassign',
  'F-020': '/conexiuni',
  'F-030': 'food-serving-title',
  'F-125': 'food-trends',
  'F-052': 'strength__places',
  'F-140': '/cont/ciclu',
  'F-141': '/cont/masuratori',
};

// A painting's file name ("art/conexiuni.jpg") is not a feature's route: image paths are dropped before the markers.
const scripts = (built: Built): string => allScripts(built).replace(/[^"'`(),=]*\.jpg/g, '');

describe('T-201 disabled features are absent from the bundle', () => {
  test('T-201 this build enables exactly the FLOW 10 selection, and every disabled feature leaves no marker', async () => {
    expect([...ENABLED_FEATURES, ...AWAITING_SELECTION, ...NOT_BUILT_FEATURES].sort()).toEqual(
      [...ELIGIBLE_FEATURES].sort(),
    );
    const js = scripts(await buildApp());
    for (const [id, marker] of Object.entries(MARKERS)) {
      expect(js.includes(marker), `${id} enabled: ${marker} present`).toBe(ENABLED_FEATURES.includes(id as FeatureId));
    }
  });

  test('T-201 a build with F-091 and F-092 disabled carries neither section while the food day stays', async () => {
    const js = scripts(await buildApp({ disable: ['F-091', 'F-092'] }));
    expect(js).not.toContain('food-water-title');
    expect(js).not.toContain('food-fasting-title');
    expect(js).toContain('/mancare');
  });

  test('T-201 a build with F-093, F-094 and F-095 disabled carries none of the goal, nutrient and target code', async () => {
    const js = scripts(await buildApp({ disable: ['F-093', 'F-094', 'F-095'] }));
    for (const marker of ['food-goals-title', 'tfood-goal-title', 'food__nutrients', 'food-targets-title'])
      expect(js).not.toContain(marker);
    expect(js).toContain('food-water-title');
    expect(js).toContain('/mancare');
  });

  test('T-201 a build with F-140 and F-141 disabled carries no cycle or measurement route or command', async () => {
    const js = scripts(await buildApp({ disable: ['F-140', 'F-141'] }));
    for (const marker of ['/cont/ciclu', 'health_save_cycle_entry', '/cont/masuratori', 'body_save_measurement'])
      expect(js, marker).not.toContain(marker);
    expect(js).toContain('/mancare');
  });

  test('T-201 a build with F-106 disabled carries no meal target code while the goals stay', async () => {
    const js = scripts(await buildApp({ disable: ['F-106'] }));
    for (const marker of ['food-meal-targets-title', 'food_set_meal_target', 'food_meal_targets', 'food.mealTargets.'])
      expect(js, marker).not.toContain(marker);
    expect(js).toContain('food-goals-title');
  });

  test('T-201 a build with F-125 disabled carries no trends route or text while the food day stays', async () => {
    const js = scripts(await buildApp({ disable: ['F-125'] }));
    for (const marker of ['/mancare/tendinte', 'food.trends.', 'food-trends']) expect(js, marker).not.toContain(marker);
    expect(js).toContain('food-water-title');
  });

  test('T-201 a build without F-073 carries no questionnaire command while the food day stays', async () => {
    const chunk = (files: Record<string, string>) =>
      Object.keys(files).filter((name) => name.includes('QuestionnairePrompt'));
    expect(chunk((await buildApp()).files)).not.toEqual([]);
    const off = await buildApp({ disable: ['F-073'] });
    expect(chunk(off.files)).toEqual([]);
    expect(scripts(off)).toContain('/mancare');
  });

  test('T-201 a build that leaves dictation out carries no speech recognition', async () => {
    expect(scripts(await buildApp())).toContain('SpeechRecognition');
    const js = scripts(await buildApp({ env: { VITE_LEAVE_OUT: 'dictation' } }));
    expect(js).not.toContain('SpeechRecognition');
    expect(js).toContain('/mancare');
  });

  test('T-201 a build with F-119 disabled carries no recipe link screen while the food day stays', async () => {
    expect(scripts(await buildApp())).toContain('recipe-source-saved');
    const js = scripts(await buildApp({ disable: ['F-119'] }));
    expect(js).not.toContain('recipe-source-saved');
    expect(js).toContain('/mancare');
  });

  test('T-201 a build with F-052 disabled carries no places route, text or filter while the workouts stay', async () => {
    const js = scripts(await buildApp({ disable: ['F-052'] }));
    for (const marker of ['/locuri', 'strength.location.', 'strength__places', 'reps.trainingPlace'])
      expect(js, marker).not.toContain(marker);
    expect(js).toContain('/antrenamente');
  });

  test('T-201 a build with F-055 disabled carries no exercise history while the workouts stay', async () => {
    const js = scripts(await buildApp({ disable: ['F-055'] }));
    expect(js).not.toContain('strength__estimate');
    expect(js).toContain('/antrenamente');
  });

  test('T-201 a build with F-096 disabled carries no records while the exercise history stays', async () => {
    const js = scripts(await buildApp({ disable: ['F-096'] }));
    expect(js).not.toContain('strength__records');
    expect(js).toContain('strength__estimate');
  });

  test('T-201 a build with F-097 disabled carries no progress graph while the records stay', async () => {
    const js = scripts(await buildApp({ disable: ['F-097'] }));
    expect(js).not.toContain('strength__progress');
    expect(js).toContain('strength__records');
  });

  test('T-201 a build with F-076 disabled carries no trainer profile route, screen or command', async () => {
    const markers = ['/cont/profil-antrenor', ':profilId', 'discovery.profile.', 'discovery_publish_profile'];
    const on = scripts(await buildApp());
    for (const marker of markers) expect(on, marker).toContain(marker);
    const off = scripts(await buildApp({ disable: ['F-076'] }));
    for (const marker of markers) expect(off, marker).not.toContain(marker);
    expect(off).toContain('/cont/prieteni');
  });

  test('T-201 a build with F-020 disabled carries no F-020 code while the rest stays', async () => {
    const js = scripts(await buildApp({ disable: ['F-020'] }));
    expect(js).not.toContain('/conexiuni');
    expect(js).toContain('/mancare');
    expect(js).toContain('/jurnal');
  });

  test('T-201 a build with every navigation feature disabled carries none of their paths', async () => {
    // F-014, F-032 and F-033 mount food routes under /mancare too (navigation.md §3 RT-08, RT-09, RT-11; WP-031..035); F-093 and F-095 mount RT-32 `/mancare/obiective`; F-030 adds the serving controls to RT-49; F-099 and F-117 mount RT-49 `/mancare/alimente-proprii` and RT-50 `/mancare/idei`; F-109 mounts RT-79 `/mancare/plan`; F-108 mounts RT-72 `/antrenamente/program`; F-118 mounts RT-82 `/mancare/cumparaturi` (Tasks 141, 315, 158, 167).
    const js = scripts(
      await buildApp({
        disable: [
          'F-014',
          'F-017',
          'F-018',
          'F-020',
          'F-032',
          'F-033',
          'F-093',
          'F-095',
          'F-030',
          'F-099',
          'F-106',
          'F-108',
          'F-109',
          'F-117',
          'F-118',
          'F-125',
          'F-140',
          'F-141',
        ],
      }),
    );
    for (const marker of Object.values(MARKERS)) expect(js).not.toContain(marker);
  });

  test('T-201 chunk sizes are reported (no budget, QG-18)', async () => {
    const built = await buildApp();
    const sizes = Object.entries(built.files)
      .filter(([name]) => name.startsWith('assets/'))
      .map(([name, text]) => ({ name, bytes: Buffer.byteLength(text) }));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every((s) => s.bytes > 0)).toBe(true);
  });
});

describe('T-201 the activity code is absent from a build without F-018 (Task 88)', () => {
  test('T-201 a production build without F-018 holds neither the activity route nor an activity. string', async () => {
    const js = scripts(await buildApp({ disable: ['F-018'] }));
    expect(js).not.toContain('/antrenamente/activitate');
    expect(js).not.toContain('activity.');
    expect(js).not.toContain('strength_log_activity');
  });
});
