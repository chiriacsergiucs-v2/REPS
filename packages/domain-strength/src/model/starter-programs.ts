// Setup wizard starter programs (docs/flow-02/wizard-starter-content.md §3 and §5, a draft not reviewed by a coach).
// Pure data and selection. Exercises are named as in the catalog import data (scripts/ops/data).

export type ProgramLevel = 'beginner' | 'intermediate' | 'advanced';
export type ProgramStyle = 'general' | 'strength' | 'athletic';
export type ProgramPlace = 'gym' | 'home';
export type ProgramTemplate = 'FB-A' | 'FB-B' | 'FB-C' | 'UP-A' | 'UP-B' | 'LO-A' | 'LO-B';

export type ProgramExercise = {
  name: string;
  sets: number;
  /** Repetitions, or seconds of hold when `hold` is set. */
  min: number;
  max: number;
  hold?: true;
  perSide?: true;
  restSeconds: number;
};
export type ProgramSession = { template: ProgramTemplate; exercises: ProgramExercise[] };
export type StarterProgram = { days: number; sessions: ProgramSession[] };

export type StarterProgramInput = {
  level: ProgramLevel;
  style: ProgramStyle;
  place: ProgramPlace;
  days: number;
  /** `null` is a skipped screening question, which counts as yes. */
  healthFlag: boolean | null;
  /** `null` gives no program: an adult cannot be assumed. */
  ageYears: number | null;
};

/** Default rest-timer seconds per style. */
export const STYLE_REST_SECONDS: Readonly<Record<ProgramStyle, { main: number; other: number }>> = Object.freeze({
  general: { main: 120, other: 90 },
  strength: { main: 180, other: 120 },
  athletic: { main: 180, other: 90 },
});

const PLANK = 'Planșă pe antebrațe';
const SIDE_PLANK = 'Planșă laterală';

const TEMPLATES: Readonly<Record<ProgramTemplate, Record<ProgramPlace, readonly string[]>>> = {
  'FB-A': {
    gym: [
      'Genuflexiuni cu bara pe spate',
      'Împins cu bara la piept din culcat',
      'Ramat la cablu din șezut',
      'Îndreptări românești cu gantere',
      PLANK,
    ],
    home: ['Genuflexiuni goblet', 'Flotări', 'Ramat cu gantera cu o mână', 'Îndreptări românești cu gantere', PLANK],
  },
  'FB-B': {
    gym: [
      'Îndreptări cu bara hexagonală',
      'Presă de umeri cu gantere',
      'Tracțiuni la helcometru',
      'Fandări înapoi cu gantere',
      'Dead bug',
    ],
    home: [
      'Fandări înapoi',
      'Flotări în V',
      'Tracțiuni în jos cu banda elastică din genunchi',
      'Punte fesieră pe un picior',
      'Dead bug',
    ],
  },
  'FB-C': {
    gym: [
      'Presă de picioare',
      'Împins cu gantere din înclinat',
      'Ramat cu gantere cu pieptul sprijinit',
      'Hip thrust cu bara',
      'Mersul fermierului',
    ],
    home: [
      'Genuflexiuni bulgărești',
      'Împins cu gantere de pe podea',
      'Ramat cu banda elastică',
      'Hip thrust cu gantera',
      SIDE_PLANK,
    ],
  },
  'UP-A': {
    gym: [
      'Împins cu bara la piept din culcat',
      'Ramat Pendlay',
      'Presă de umeri cu gantere',
      'Tracțiuni la helcometru',
      'Extensii pentru triceps la cablu',
    ],
    home: [
      'Flotări',
      'Ramat cu gantere din aplecat',
      'Presă de umeri cu gantere',
      'Tracțiuni în jos cu banda elastică din șezut',
      'Depărtări cu banda elastică',
    ],
  },
  'UP-B': {
    gym: [
      'Presă de umeri din picioare',
      'Tracțiuni asistate',
      'Împins cu gantere din înclinat',
      'Ramat la cablu din șezut',
      'Flexii pentru biceps cu gantere',
    ],
    home: [
      'Flotări în V',
      'Ramat cu gantera cu o mână',
      'Împins cu gantere de pe podea',
      'Ramat cu banda elastică',
      'Flexii pentru biceps cu gantere',
    ],
  },
  'LO-A': {
    gym: [
      'Genuflexiuni cu bara pe spate',
      'Îndreptări românești cu bara',
      'Fandări din mers',
      'Flexii de picioare din șezut',
      'Ridicări pe vârfuri din picioare',
    ],
    home: [
      'Genuflexiuni goblet',
      'Îndreptări românești cu gantere',
      'Fandări din mers',
      'Flexii de picioare cu banda din picioare',
      'Ridicări pe vârfuri din picioare',
    ],
  },
  'LO-B': {
    gym: [
      'Îndreptări cu bara hexagonală',
      'Genuflexiuni frontale',
      'Hip thrust cu bara',
      'Urcări pe bancă cu gantere',
      'Pallof press',
    ],
    home: [
      'Genuflexiuni bulgărești',
      'Genuflexiuni fără greutate',
      'Punte fesieră pe un picior',
      'Urcări pe bancă cu gantere',
      SIDE_PLANK,
    ],
  },
};

const POWER_BLOCK: Readonly<Record<ProgramPlace, readonly string[]>> = {
  gym: ['Sărituri pe cutie', 'Trântire de minge medicinală'],
  home: ['Săritură în lungime de pe loc', 'Sărituri din genuflexiune'],
};

const DAY_SESSIONS: Readonly<Record<number, readonly ProgramTemplate[]>> = {
  2: ['FB-A', 'FB-B'],
  3: ['FB-A', 'FB-B', 'FB-C'],
  4: ['UP-A', 'LO-A', 'UP-B', 'LO-B'],
  5: ['UP-A', 'LO-A', 'UP-B', 'LO-B', 'FB-C'],
};

const MAX_DAYS: Readonly<Record<ProgramLevel, number>> = { beginner: 3, intermediate: 4, advanced: 5 };

/** sets, lowest and highest repetitions, rest in seconds */
type Dose = readonly [sets: number, min: number, max: number, restSeconds: number];
type StyleDose = { main: Dose; other: Dose; power?: Dose };

const DOSES: Readonly<Record<ProgramStyle, Record<ProgramLevel, StyleDose>>> = {
  general: {
    beginner: { main: [2, 8, 12, 120], other: [2, 8, 12, 90] },
    intermediate: { main: [3, 8, 12, 120], other: [2, 10, 12, 90] },
    advanced: { main: [3, 6, 10, 150], other: [3, 8, 12, 90] },
  },
  strength: {
    beginner: { main: [3, 8, 8, 150], other: [2, 8, 12, 90] },
    intermediate: { main: [3, 4, 6, 180], other: [3, 8, 10, 120] },
    advanced: { main: [4, 3, 6, 240], other: [3, 6, 10, 120] },
  },
  athletic: {
    beginner: { main: [2, 8, 10, 120], other: [2, 10, 10, 90], power: [2, 3, 3, 120] },
    intermediate: { main: [3, 5, 8, 150], other: [2, 8, 10, 90], power: [3, 3, 3, 180] },
    advanced: { main: [3, 3, 6, 180], other: [3, 8, 8, 90], power: [4, 3, 3, 180] },
  },
};

const dosed = (name: string, [sets, min, max, restSeconds]: Dose): ProgramExercise => {
  if (name === PLANK) return { name, sets, min: 10, max: 30, hold: true, restSeconds };
  if (name === SIDE_PLANK) return { name, sets, min: 10, max: 30, hold: true, perSide: true, restSeconds };
  if (name === 'Dead bug' || name === 'Pallof press')
    return { name, sets, min: 8, max: 10, perSide: true, restSeconds };
  return { name, sets, min, max, restSeconds };
};

/**
 * The starter program, or `null` under a positive or skipped screening, an unknown age or an age under 18. Days outside
 * what the level is offered are brought into range: 2 at least; 3, 4 and 5 at most for the three levels.
 */
export function starterProgram(input: StarterProgramInput): StarterProgram | null {
  if (input.healthFlag !== false || input.ageYears === null || input.ageYears < 18) return null;
  const days = Math.min(Math.max(input.days, 2), MAX_DAYS[input.level]);
  const dose = DOSES[input.style][input.level];
  const { power } = dose;
  return {
    days,
    sessions: DAY_SESSIONS[days]!.map((template) => ({
      template,
      exercises: [
        ...(power ? POWER_BLOCK[input.place].map((name) => dosed(name, power)) : []),
        // Slots 1-2 are the main lifts.
        ...TEMPLATES[template][input.place].map((name, slot) => dosed(name, slot < 2 ? dose.main : dose.other)),
      ],
    })),
  };
}

/** From 45, a beginner is shown a note before a strength or athletic plan. */
export const needsAgeNote = (ageYears: number, style: ProgramStyle, level: ProgramLevel): boolean =>
  ageYears >= 45 && level === 'beginner' && style !== 'general';
