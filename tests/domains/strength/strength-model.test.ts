// strength model (WP-040..WP-048; S1 unit): set validation, prefill, unit conversion, plates, calendar, rest countdown,
// volume load, draft integrity and name normalization; the provisional CSV (WP-061) moved to
// tests/transfer/export-csv.test.ts (G-038). Vectors are the TV rows of docs/flow-09/integrated-baseline-draft.md; each test name carries its T id.
import { describe, expect, test } from 'vitest';
import {
  addSet,
  computePlateBreakdown,
  convertLoadForDisplay,
  deleteSet,
  estimateForSet,
  estimateOneRepMax,
  finishPayload,
  formatCountdown,
  monthGrid,
  newDraft,
  normalizeExerciseName,
  parseDraft,
  reachableSums,
  restCountdown,
  restoreSet,
  selectResumeSet,
  validateDuration,
  validateExerciseName,
  validateSet,
  volumeLoad,
  type PlateInput,
  type WorkoutDraft,
} from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, CivilMonth, IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';

const D = (v: string) => v as Decimal;
const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const ROW = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;
const SQUAT = 'bbbbbbbb-0000-4000-8000-000000000002' as Uuid;
const BUCHAREST = 'Europe/Bucharest' as IanaZone;

function draftWith(sets: { exerciseId: Uuid; load: string; unit: 'kg' | 'lb'; reps: number }[]): WorkoutDraft {
  let draft = newDraft({ accountId: A, sessionId: ROW, now: '2026-12-08T08:00:00.000Z' as Instant, zone: BUCHAREST });
  sets.forEach((s, i) => {
    draft = addSet(draft, {
      id: `cccccccc-0000-4000-8000-${String(i + 1).padStart(12, '0')}` as Uuid,
      exerciseId: s.exerciseId,
      exerciseName: s.exerciseId === ROW ? 'Ramat cu bara' : 'Genuflexiuni',
      loadValue: D(s.load),
      loadUnit: s.unit,
      reps: s.reps,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  return draft;
}

describe('set validation (C-ST-05)', () => {
  test('T-035 reps 0 refused, reps 1 accepted, load 0 accepted, load below 0 refused, unit outside kg/lb refused', () => {
    expect(validateSet({ load: '30', unit: 'kg', reps: '0' }).ok).toBe(false);
    expect(validateSet({ load: '30', unit: 'kg', reps: '1' })).toEqual({
      ok: true,
      value: { loadValue: '30', loadUnit: 'kg', reps: 1 },
    });
    expect(validateSet({ load: '0', unit: 'kg', reps: '5' }).ok).toBe(true);
    const negative = validateSet({ load: '-2,5', unit: 'kg', reps: '5' });
    expect(negative.ok ? [] : negative.error.map((p) => p.code)).toEqual(['negative']);
    const unit = validateSet({ load: '30', unit: 'st' as never, reps: '5' });
    expect(unit.ok ? [] : unit.error.map((p) => p.field)).toEqual(['loadUnit']);
  });

  test('T-035 a comma or a point is accepted and kept exact: "37,5" is 37.5', () => {
    expect(validateSet({ load: '37,5', unit: 'kg', reps: '8' })).toMatchObject({
      ok: true,
      value: { loadValue: '37.5' },
    });
    expect(validateSet({ load: '37.5', unit: 'lb', reps: '8' })).toMatchObject({
      ok: true,
      value: { loadValue: '37.5' },
    });
    const fraction = validateSet({ load: '30', unit: 'kg', reps: '8,5' });
    expect(fraction.ok ? [] : fraction.error.map((p) => p.code)).toEqual(['not_integer']);
  });
});

describe('prefill (C-ST-11)', () => {
  const previous = {
    sessionId: SQUAT,
    sessionDate: '2026-12-07' as CivilDate,
    loadValue: D('30'),
    loadUnit: 'kg' as const,
    reps: 8,
  };

  test('T-066 TV-016 previous set in this session, else the latest confirmed session, else empty', () => {
    const own = draftWith([
      { exerciseId: ROW, load: '30', unit: 'kg', reps: 8 },
      { exerciseId: ROW, load: '32.5', unit: 'kg', reps: 6 },
    ]);
    expect(selectResumeSet(ROW, own, previous)).toEqual({
      loadValue: '32.5',
      loadUnit: 'kg',
      reps: 6,
      from: { kind: 'this_session' },
    });
    expect(selectResumeSet(ROW, draftWith([]), previous)).toEqual({
      loadValue: '30',
      loadUnit: 'kg',
      reps: 8,
      from: { kind: 'previous_session', sessionDate: '2026-12-07' },
    });
    expect(selectResumeSet(ROW, draftWith([]), null)).toBeNull();
  });

  test('T-069 a last set in lb prefills lb with the value unconverted', () => {
    const lb = { ...previous, loadValue: D('100'), loadUnit: 'lb' as const };
    expect(selectResumeSet(ROW, draftWith([]), lb)).toMatchObject({ loadValue: '100', loadUnit: 'lb' });
  });

  test('T-074 property: prefill never comes from another exercise or from a discarded draft', () => {
    let seed = 7;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let round = 0; round < 500; round += 1) {
      const sets = Array.from({ length: rand(6) }, () => ({
        exerciseId: rand(2) === 0 ? ROW : SQUAT,
        load: String(rand(200)),
        unit: (rand(2) === 0 ? 'kg' : 'lb') as 'kg' | 'lb',
        reps: 1 + rand(12),
      }));
      const draft = draftWith(sets);
      const result = selectResumeSet(ROW, draft, null);
      const own = draft.sets.filter((s) => s.exerciseId === ROW);
      if (own.length === 0) expect(result).toBeNull();
      else expect(result).toMatchObject({ loadValue: own.at(-1)?.loadValue, from: { kind: 'this_session' } });
      // A discarded draft is gone from the device: the next draft starts empty and offers only the server's set.
      expect(selectResumeSet(ROW, draftWith([]), null)).toBeNull();
    }
  });
});

describe('units and volume (C-ST-24, BR-036)', () => {
  test('T-073 TV-015 100 lb shown as 45.36 kg for comparison; the stored value stays 100 lb', () => {
    const stored = { value: D('100'), from: 'lb' as const, to: 'kg' as const };
    expect(convertLoadForDisplay(stored)).toBe('45.36');
    expect(stored.value).toBe('100');
  });

  test('T-151 TV-021 volume load 700 kg·reps for all sets and 540 for the working sets', () => {
    const warmUp = { loadValue: D('20'), reps: 8 };
    const working = [
      { loadValue: D('30'), reps: 8 },
      { loadValue: D('30'), reps: 10 },
    ];
    expect(volumeLoad([warmUp, ...working])).toBe('700');
    expect(volumeLoad(working)).toBe('540');
  });
});

describe('plates (C-ST-18)', () => {
  const kg = (target: string, bar: string, pairs: [string, number][], collar: string | null = null): PlateInput => ({
    target: D(target),
    targetUnit: 'kg',
    equipment: {
      unit: 'kg',
      barMass: D(bar),
      collarsCounted: collar !== null,
      collarMass: collar === null ? null : D(collar),
      platePairs: pairs.map(([mass, n]) => ({ mass: D(mass), pairs: n })),
    },
  });

  test('T-141 TV-017 35 kg on a 20 kg bar with 2 × 2.5 kg collars and {5 × 1}: 5 kg per side', () => {
    expect(computePlateBreakdown(kg('35', '20', [['5', 1]], '2.5'))).toEqual({
      ok: true,
      value: { kind: 'plates', perSide: [{ mass: '5', count: 1 }] },
    });
  });

  test('T-142 TV-018 30 kg on a 15 kg bar with collars counted: 5 kg per side', () => {
    expect(computePlateBreakdown(kg('30', '15', [['5', 1]], '2.5'))).toMatchObject({
      value: { kind: 'plates', perSide: [{ mass: '5', count: 1 }] },
    });
  });

  test('T-143 TV-019 36 kg cannot be assembled; nearest 35 kg and 40 kg', () => {
    expect(
      computePlateBreakdown(
        kg('36', '20', [
          ['5', 2],
          ['2.5', 1],
        ]),
      ),
    ).toEqual({
      ok: true,
      value: { kind: 'cannot_be_assembled', below: '35', above: '40' },
    });
  });

  test('T-144 TV-030 40 kg with {5 × 2, 10 × 1}: one 10 kg plate per side', () => {
    expect(
      computePlateBreakdown(
        kg('40', '20', [
          ['5', 2],
          ['10', 1],
        ]),
      ),
    ).toMatchObject({
      value: { kind: 'plates', perSide: [{ mass: '10', count: 1 }] },
    });
  });

  test('T-145 TV-020 a target below the bar and collars is reported', () => {
    expect(computePlateBreakdown(kg('15', '20', [['5', 1]]))).toEqual({ ok: true, value: { kind: 'below_bar' } });
  });

  test('T-146 TV-031 mixed kg and lb inputs are refused', () => {
    const mixed = { ...kg('35', '20', [['5', 1]]), targetUnit: 'lb' as const };
    expect(computePlateBreakdown(mixed)).toMatchObject({ ok: false, error: { code: 'mixed_units' } });
  });

  test('T-149 property: the exact search equals brute force and sums exactly in thousandths', () => {
    let seed = 11;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const masses = ['1.25', '2.5', '5', '10', '15', '20', '0.5'];
    for (let round = 0; round < 200; round += 1) {
      const types = Array.from({ length: 1 + rand(3) }, () => ({
        mass: masses[rand(masses.length)] ?? '5',
        pairs: 1 + rand(3),
      }));
      const merged = new Map<string, number>();
      for (const t of types) merged.set(t.mass, (merged.get(t.mass) ?? 0) + t.pairs);
      // Brute force: every count vector.
      const list = [...merged].map(([m, p]) => ({ mass: BigInt(Math.round(Number(m) * 1000)), pairs: p }));
      const brute = new Set<bigint>();
      const walk = (i: number, sum: bigint) => {
        const type = list[i];
        if (!type) return void brute.add(sum);
        for (let k = 0; k <= type.pairs; k += 1) walk(i + 1, sum + type.mass * BigInt(k));
      };
      walk(0, 0n);
      expect(new Set(reachableSums(list).keys())).toEqual(brute);
      const side = [...brute][rand(brute.size)] ?? 0n;
      const target = (20000n + 2n * side).toString();
      const targetKg = `${target.slice(0, -3) || '0'}.${target.slice(-3)}`.replace(/\.?0+$/, '');
      const result = computePlateBreakdown(
        kg(
          targetKg,
          '20',
          [...merged].map(([m, p]) => [m, p]),
        ),
      );
      if (side === 0n) expect(result).toMatchObject({ value: { kind: 'bar_only' } });
      else {
        expect(result.ok && result.value.kind === 'plates').toBe(true);
        if (result.ok && result.value.kind === 'plates') {
          const sum = result.value.perSide.reduce(
            (s, p) => s + BigInt(Math.round(Number(p.mass) * 1000)) * BigInt(p.count),
            0n,
          );
          expect(sum).toBe(side);
        }
      }
    }
  });
});

describe('calendar and dates (BR-042, BR-045)', () => {
  test('T-135 weeks start on Monday and month boundaries are correct', () => {
    const december = monthGrid('2026-12' as CivilMonth);
    // 1 Dec 2026 is a Tuesday: one blank Monday cell, then 1..31.
    expect(december[0]?.[0]).toBeNull();
    expect(december[0]?.[1]).toBe('2026-12-01');
    expect(december.flat().filter(Boolean)).toHaveLength(31);
    expect(december.flat().filter(Boolean).at(-1)).toBe('2026-12-31');
    const february = monthGrid('2027-02' as CivilMonth);
    expect(february.flat().filter(Boolean)).toHaveLength(28);
    expect(
      monthGrid('2028-02' as CivilMonth)
        .flat()
        .filter(Boolean),
    ).toHaveLength(29);
  });

  test('T-136 the session date is the local date at start and a later zone change does not move it', () => {
    const draft = newDraft({
      accountId: A,
      sessionId: ROW,
      now: '2026-12-07T22:30:00.000Z' as Instant,
      zone: BUCHAREST,
    });
    expect(draft.sessionDate).toBe('2026-12-08');
    const moved = { ...draft, entryZone: 'America/New_York' as IanaZone };
    expect(finishPayload(moved).sessionDate).toBe('2026-12-08');
  });
});

describe('rest timer (C-ST-16, C-ST-17)', () => {
  test('T-140 after 60 s in background the remaining time is 90 − 60 within 1 s', () => {
    const run = { startedAt: '2026-12-08T08:00:00.000Z' as Instant, durationSeconds: 90 };
    expect(restCountdown({ ...run, now: '2026-12-08T08:01:00.000Z' as Instant })).toEqual({
      remainingSeconds: 30,
      done: false,
    });
    expect(restCountdown({ ...run, now: '2026-12-08T08:01:30.000Z' as Instant })).toEqual({
      remainingSeconds: 0,
      done: true,
    });
    expect(formatCountdown(90)).toBe('01:30');
  });

  test('T-140 no default duration: 0 seconds is refused, minutes and seconds are typed', () => {
    expect(validateDuration('0', '0').ok).toBe(false);
    expect(validateDuration('', '').ok).toBe(false);
    expect(validateDuration('1', '30')).toEqual({ ok: true, value: 90 });
  });
});

describe('draft integrity (C-ST-25, F-019)', () => {
  test('T-080 an unreadable record is reported (null), never repaired', () => {
    const good = draftWith([{ exerciseId: ROW, load: '30', unit: 'kg', reps: 8 }]);
    expect(parseDraft(JSON.parse(JSON.stringify(good)) as Record<string, unknown>)).toEqual(good);
    expect(
      parseDraft({ ...good, sets: [{ ...good.sets[0], reps: 0 }] } as unknown as Record<string, unknown>),
    ).toBeNull();
    expect(parseDraft({ ...good, schemaVersion: 2 } as unknown as Record<string, unknown>)).toBeNull();
  });

  test('T-077 TV-027 positions stay 1..n after delete and undo, in saved order, with no duplicates', () => {
    const draft = draftWith([
      { exerciseId: ROW, load: '30', unit: 'kg', reps: 8 },
      { exerciseId: ROW, load: '30', unit: 'kg', reps: 10 },
    ]);
    const first = draft.sets[0];
    if (!first) throw new Error('fixture');
    const removed = deleteSet(draft, first.id);
    expect(removed.sets.map((s) => s.position)).toEqual([1]);
    const back = restoreSet(removed, first);
    expect(back.sets.map((s) => [s.position, s.reps])).toEqual([
      [1, 8],
      [2, 10],
    ]);
  });
});

describe('exercise names (C-ST-26)', () => {
  test('T-031 the device key is lower(NFC(trim)), the parity vector of strength_exercises.sql', () => {
    expect(normalizeExerciseName('  Împins Cu Bara  ')).toBe('împins cu bara');
    // G-122: the same vector as supabase/tests/strength_exercises.sql; the server trims what String.trim trims.
    expect(normalizeExerciseName('\t Squat\u00a0\u3000\ufeff\n')).toBe('squat');
    // G-122: the case-folding vector of supabase/tests/strength_exercises.sql (U+0130, U+1E9E, final sigma).
    expect(normalizeExerciseName('\u0130stanbul \u1E9E \u0391\u03A3')).toBe('i\u0307stanbul \u00DF \u03B1\u03C2');
    expect(normalizeExerciseName('Împins'.normalize('NFD'))).toBe(normalizeExerciseName('Împins'));
  });

  test('T-033 an empty name after trimming is invalid', () => {
    expect(validateExerciseName('   ').ok).toBe(false);
    expect(validateExerciseName(' Fandări ')).toEqual({ ok: true, value: 'Fandări' });
  });
});

describe('estimated one-rep max (WP-099; F-055, ADR-029, D-497, D-498)', () => {
  const estimate = (load: string, reps: number, unit: 'kg' | 'lb' = 'kg') =>
    estimateOneRepMax({ loadValue: D(load), loadUnit: unit, reps });
  const set = (load: string, reps: number, excludedFromComparison = false) => ({
    loadValue: D(load),
    loadUnit: 'kg' as const,
    reps,
    excludedFromComparison,
  });

  test('T-300 the Epley estimate of 100 kg x 5 is 116.67 kg, labelled epley version 1, in the unit of the set', () => {
    expect(estimate('100', 5)).toEqual({ value: '116.67', unit: 'kg', model: 'epley', version: 1 });
    expect(estimate('225', 3, 'lb')).toEqual({ value: '247.5', unit: 'lb', model: 'epley', version: 1 });
  });

  test('T-300 the value is exact and rounds half away from zero to two places (no binary float)', () => {
    expect(estimate('37.5', 8)?.value).toBe('47.5');
    expect(estimate('0.1', 1)?.value).toBe('0.1');
    expect(estimate('62.25', 10)?.value).toBe('83');
    expect(estimate('100.005', 6)?.value).toBe('120.01');
  });

  test('T-300 a load of 0 or less, reps below 1, 13 reps and a fraction give no estimate and never a zero; 12 reps gives one', () => {
    expect(estimate('0', 5)).toBeNull();
    expect(estimate('-20', 5)).toBeNull();
    expect(estimate('100', 0)).toBeNull();
    expect(estimate('100', -1)).toBeNull();
    expect(estimate('100', 13)).toBeNull();
    expect(estimate('100', 2.5)).toBeNull();
    expect(estimate('100', 12)?.value).toBe('140');
    expect(estimate('100', 1)?.value).toBe('103.33');
  });

  test('T-300 a set excluded from comparison has no estimate; the raw set is not changed', () => {
    const excluded = set('100', 5, true);
    expect(estimateForSet(excluded)).toBeNull();
    expect(estimateForSet(set('100', 5))?.value).toBe('116.67');
    expect(excluded).toEqual(set('100', 5, true));
  });
});
