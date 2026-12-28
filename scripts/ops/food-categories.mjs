// One set of food categories for the catalog, mapped from what each source states. A food whose source states none has
// none: nothing is read from its name.

const SETS = {
  dairy_eggs: {
    pnns: ['Cheese', 'Milk and yogurt', 'Dairy desserts', 'Eggs'],
    tags: ['en:dairies'],
    usda: ['Dairy and Egg Products'],
  },
  meat: {
    pnns: ['Meat', 'Processed meat'],
    tags: ['en:meats', 'en:meats-and-their-products'],
    usda: [
      'Beef Products',
      'Pork Products',
      'Poultry Products',
      'Lamb, Veal, and Game Products',
      'Sausages and Luncheon Meats',
    ],
  },
  fish: { pnns: ['Fish and seafood'], usda: ['Finfish and Shellfish Products'] },
  vegetables: {
    pnns: ['Vegetables', 'Legumes', 'Potatoes'],
    usda: ['Vegetables and Vegetable Products', 'Legumes and Legume Products'],
  },
  fruit: { pnns: ['Fruits', 'Dried fruits'], usda: ['Fruits and Fruit Juices'] },
  nuts_seeds: { pnns: ['Nuts'], tags: ['en:seeds'], usda: ['Nut and Seed Products'] },
  cereals: {
    pnns: ['Bread', 'Cereals', 'Breakfast cereals'],
    usda: ['Baked Products', 'Breakfast Cereals', 'Cereal Grains and Pasta'],
  },
  sweets: {
    pnns: ['Biscuits and cakes', 'Sweets', 'Chocolate products', 'Pastries', 'Ice cream'],
    tags: ['en:sweet-snacks', 'en:desserts', 'en:sweeteners', 'en:cocoa-and-its-products'],
    usda: ['Sweets'],
  },
  salty_snacks: { pnns: ['Appetizers', 'Salty and fatty products'], tags: ['en:salty-snacks'], usda: ['Snacks'] },
  fats: { pnns: ['Fats'], usda: ['Fats and Oils'] },
  sauces_soups_spices: {
    pnns: ['Dressings and sauces', 'Soups'],
    tags: ['en:condiments', 'en:sauces', 'en:spices'],
    usda: ['Soups, Sauces, and Gravies', 'Spices and Herbs'],
  },
  drinks: {
    pnns: [
      'Sweetened beverages',
      'Artificially sweetened beverages',
      'Teas and herbal teas and coffees',
      'Waters and flavored waters',
      'Fruit juices',
      'Fruit nectars',
      'Unsweetened beverages',
      'Plant-based milk substitutes',
    ],
    tags: ['en:beverages'],
    usda: ['Beverages'],
  },
  alcohol: { pnns: ['Alcoholic beverages'], usda: ['Alcoholic Beverages'] },
  ready_meals: {
    pnns: ['One-dish meals', 'Pizza pies and quiches', 'Sandwiches'],
    usda: ['Fast Foods', 'Restaurant Foods', 'Meals, Entrees, and Side Dishes'],
  },
  other: {
    pnns: ['Baby foods', 'Baby milks'],
    tags: ['en:dietary-supplements', 'en:bodybuilding-supplements'],
    usda: ['Baby Foods', 'American Indian/Alaska Native Foods'],
  },
};

const byKind = (kind) =>
  new Map(Object.entries(SETS).flatMap(([category, set]) => (set[kind] ?? []).map((value) => [value, category])));
const PNNS = byKind('pnns');
const USDA = byKind('usda');
// Tags are read in this order: the narrower one first (a supplement is also tagged as a drink or a sweet).
const TAGS = ['other', 'dairy_eggs', 'meat', 'nuts_seeds', 'sauces_soups_spices', 'drinks', 'sweets', 'salty_snacks'];

export function offCategory(pnnsGroup, categoriesTags) {
  const stated = PNNS.get(pnnsGroup);
  if (stated) return stated;
  const tags = new Set(categoriesTags.split(','));
  return TAGS.find((category) => SETS[category].tags.some((tag) => tags.has(tag))) ?? null;
}

export const usdaCategory = (description) => USDA.get(description) ?? null;
