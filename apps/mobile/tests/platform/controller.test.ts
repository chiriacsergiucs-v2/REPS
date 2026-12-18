// Task 721: the phone's controller identity (platform/controller.ts) reads EXPO_PUBLIC_CONTROLLER_* at load; the pure
// parser is @reps/shared/controller (tests/shared and the web's tests cover its web wrapper).
import { parseControllerIdentity, CONTROLLER_PLACEHOLDER } from '@reps/shared/controller';

const NAMES = [
  'EXPO_PUBLIC_CONTROLLER_NAME',
  'EXPO_PUBLIC_CONTROLLER_CUI',
  'EXPO_PUBLIC_CONTROLLER_REG_COM',
  'EXPO_PUBLIC_CONTROLLER_CONTACT',
  'EXPO_PUBLIC_BUILD_SHA',
] as const;
const saved = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));

function load(env: Partial<Record<(typeof NAMES)[number], string>>) {
  for (const n of NAMES) {
    if (env[n] === undefined) Reflect.deleteProperty(process.env, n);
    else process.env[n] = env[n];
  }
  jest.resetModules();
  return jest.requireActual<typeof import('../../src/platform/controller.ts')>('../../src/platform/controller.ts');
}

afterAll(() => {
  for (const n of NAMES) {
    if (saved[n] === undefined) Reflect.deleteProperty(process.env, n);
    else process.env[n] = saved[n];
  }
});

describe('phone controller identity', () => {
  it('shows every approved placeholder while the build sets nothing', () => {
    const { controller, buildSha } = load({});
    expect(controller.ok && controller.value).toMatchObject({
      name: CONTROLLER_PLACEHOLDER.name,
      cui: CONTROLLER_PLACEHOLDER.cui,
      regCom: null,
      contact: null,
      placeholders: ['name', 'cui', 'regCom', 'contact'],
      isPlaceholder: true,
    });
    expect(buildSha).toBe('dev');
  });
  it('reads the four build values and the commit', () => {
    const { controller, buildSha } = load({
      EXPO_PUBLIC_CONTROLLER_NAME: ' Firma Test SRL ',
      EXPO_PUBLIC_CONTROLLER_CUI: 'RO111',
      EXPO_PUBLIC_CONTROLLER_REG_COM: 'J40/1/2026',
      EXPO_PUBLIC_CONTROLLER_CONTACT: 'a@b.ro',
      EXPO_PUBLIC_BUILD_SHA: 'abc123',
    });
    expect(controller).toEqual({
      ok: true,
      value: {
        name: 'Firma Test SRL',
        cui: 'RO111',
        regCom: 'J40/1/2026',
        contact: 'a@b.ro',
        placeholders: [],
        isPlaceholder: false,
      },
    });
    expect(buildSha).toBe('abc123');
  });
  it('refuses a value with a line break, naming the field', () => {
    const { controller } = load({ EXPO_PUBLIC_CONTROLLER_CUI: 'RO1\n2' });
    expect(controller).toEqual({ ok: false, error: { kind: 'invalid', field: 'cui' } });
  });
  it('counts a configured "în curs de înregistrare" as no Trade Register number', () => {
    const r = parseControllerIdentity({ regCom: 'În curs de înregistrare' });
    expect(r.ok && r.value.regCom).toBeNull();
  });
});
