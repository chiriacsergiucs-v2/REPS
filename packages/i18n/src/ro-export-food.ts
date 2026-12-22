// Romanian text of the food export section of SCR-055 (Task 98; proposed here, for the copy review). Kept out of the
// merged `ro` table and loaded with the section's own chunk, so the start bundle stays within its budget (QG-18,
// D-481). Typed keys as `t()` (QG-07); the column names are provisional (Question 164).
export const roExportFood = {
  'exportFood.title': 'Exportă mâncarea (CSV)',
  'exportFood.scope':
    'Fișierul conține doar intrările tale de mâncare din interval și totalul zilei, fără notițe, comentarii sau antrenamente.',
  'exportFood.download': 'Descarcă mâncarea',
  'exportFood.from': 'De la data',
  'exportFood.to': 'Până la data',
  'exportFood.rangeRequired': 'Alege ambele date.',
  'exportFood.rangeInvalid': 'Data de sfârșit nu poate fi înaintea celei de început.',
  'exportFood.none': 'Nicio intrare în acest interval',
  'exportFood.col.entryId': 'id_intrare',
  'exportFood.col.journalDate': 'data',
  'exportFood.col.foodName': 'aliment',
  'exportFood.col.labelEnergyValue': 'eticheta',
  'exportFood.col.basis': 'baza',
  'exportFood.col.portionQuantity': 'portie',
  'exportFood.col.portionMeasure': 'masura',
  'exportFood.col.energyValue': 'energie',
  'exportFood.col.energyUnit': 'unitate',
  'exportFood.col.proteinPerBasis': 'proteine',
  'exportFood.col.fatPerBasis': 'grasimi',
  'exportFood.col.carbohydratePerBasis': 'carbohidrati',
  'exportFood.col.fibrePerBasis': 'fibre',
  'exportFood.col.sugarsPerBasis': 'zaharuri',
  'exportFood.col.saltPerBasis': 'sare',
  'exportFood.col.saturatedFatPerBasis': 'grasimi_saturate',
  'exportFood.col.cholesterolPerBasis': 'colesterol',
  'exportFood.col.sodiumPerBasis': 'sodiu',
  'exportFood.col.dayTotal': 'total_zi',
  'exportFood.col.dayEntryCount': 'intrari_zi',
  'exportFood.col.eatenTime': 'ora',
  'exportFood.col.mealLabel': 'nume_masa',
} as const satisfies Record<string, string>;

export type ExportFoodKey = keyof typeof roExportFood;

export function tFood(key: ExportFoodKey): string {
  return roExportFood[key];
}
