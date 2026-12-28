// Vitamins and minerals per 100 g, in the units of EFSA's reference values. A value the source lacks is absent, never
// zero (BR-008). Folate is what the source states (USDA: dietary folate equivalents); vitamin A likewise (USDA: RAE).

// key → [USDA FDC nutrient id (already in the key's unit), Open Food Facts column (grams), largest plausible value].
// The bound only drops typing errors in the crowd-entered Open Food Facts values (a calcium of 1,576 g per 100 g).
export const MICRONUTRIENTS = {
  calcium_mg: [1087, 'calcium', 10000],
  iron_mg: [1089, 'iron', 500],
  magnesium_mg: [1090, 'magnesium', 5000],
  phosphorus_mg: [1091, 'phosphorus', 10000],
  potassium_mg: [1092, 'potassium', 60000],
  zinc_mg: [1095, 'zinc', 500],
  copper_mg: [1098, 'copper', 100],
  manganese_mg: [1101, 'manganese', 500],
  selenium_ug: [1103, 'selenium', 10000],
  iodine_ug: [1100, 'iodine', 1000000],
  molybdenum_ug: [1102, 'molybdenum', 10000],
  fluoride_ug: [1099, 'fluoride', 100000],
  chloride_mg: [null, 'chloride', 70000],
  vitamin_a_ug: [1106, 'vitamin-a', 100000],
  vitamin_d_ug: [1114, 'vitamin-d', 1000],
  vitamin_e_mg: [1109, 'vitamin-e', 1000],
  vitamin_k_ug: [1185, 'vitamin-k', 10000],
  vitamin_c_mg: [1162, 'vitamin-c', 20000],
  vitamin_b1_mg: [1165, 'vitamin-b1', 200],
  vitamin_b2_mg: [1166, 'vitamin-b2', 200],
  niacin_mg: [1167, 'vitamin-pp', 1000],
  pantothenic_acid_mg: [1170, 'pantothenic-acid', 1000],
  vitamin_b6_mg: [1175, 'vitamin-b6', 500],
  biotin_ug: [1176, 'biotin', 100000],
  folate_ug: [1190, 'vitamin-b9', 100000],
  vitamin_b12_ug: [1178, 'vitamin-b12', 10000],
  choline_mg: [1180, 'choline', 5000],
};

const PER_GRAM = { mg: 1000, ug: 1000000 };
const round = (value) => Number(value.toPrecision(4));

/** `read(key)` answers the amount in the key's unit, or NaN. Null when the source states none. */
export function micronutrients(read) {
  const out = {};
  for (const [key, [, , max]] of Object.entries(MICRONUTRIENTS)) {
    const value = read(key);
    if (value >= 0 && value <= max) out[key] = round(value);
  }
  return Object.keys(out).length ? out : null;
}

/** Open Food Facts states grams per 100 g. */
export const offMicronutrients = (cell) =>
  micronutrients((key) => {
    const text = cell(`${MICRONUTRIENTS[key][1]}_100g`);
    return text === '' ? NaN : Number(text) * PER_GRAM[key.slice(-2)];
  });

export const usdaMicronutrients = (amounts) => micronutrients((key) => amounts.get(MICRONUTRIENTS[key][0]) ?? NaN);
