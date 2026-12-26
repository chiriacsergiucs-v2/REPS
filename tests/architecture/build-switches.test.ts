// Tasks 391 (4), 418, 441, 442: Care Circle is off in every build; the ingredient builder and dictation are in by
// default and each can be left out of a build.
import { describe, expect, test } from 'vitest';
import { featureDefines, switchDefines, UNREGISTERED_SWITCHES } from '../../apps/web/src/app/features.ts';

describe('build switches', () => {
  test('Care Circle is defined false in every build', () => {
    expect(UNREGISTERED_SWITCHES.__CARE_CIRCLE__).toBe('false');
    expect(featureDefines().__CARE_CIRCLE__).toBe('false');
  });

  test('the builder and dictation are in unless named', () => {
    expect(switchDefines()).toEqual({ __INGREDIENT_BUILDER__: 'true', __DICTATION__: 'true' });
    expect(switchDefines('dictation')).toEqual({ __INGREDIENT_BUILDER__: 'true', __DICTATION__: 'false' });
    expect(switchDefines(' ingredient-builder , dictation')).toEqual({
      __INGREDIENT_BUILDER__: 'false',
      __DICTATION__: 'false',
    });
  });
});

describe('VITE_LEAVE_OUT names', () => {
  test('an unknown name fails, naming it and the known ones', () => {
    expect(() => switchDefines('dictaton')).toThrow(
      'VITE_LEAVE_OUT: unknown name dictaton; known: ingredient-builder, dictation',
    );
    expect(() => switchDefines('dictation,builder,x')).toThrow(/unknown name builder, x/);
  });

  test('empty entries are ignored', () => {
    expect(switchDefines(' , ,')).toEqual(switchDefines());
    expect(switchDefines('dictation,')).toEqual({ __INGREDIENT_BUILDER__: 'true', __DICTATION__: 'false' });
  });
});
