// Nutri-Score display (Task 257, PT-509; F-100). Owner answer to Question 119 (2026-12-17): the grade is the Open Food
// Facts one, shown with its source; no own formula. A product without a grade is unavailable, never a number or a
// guessed letter (BR-008).

/** The letters the database column allows (`food_catalog_products.nutriscore_grade`, Task 256). */
export type NutriScoreGrade = 'a' | 'b' | 'c' | 'd' | 'e';

export type NutriScore = { kind: 'grade'; letter: Uppercase<NutriScoreGrade> } | { kind: 'unavailable' };

/** A read that does not carry the grade (undefined) is unavailable too. */
export function nutriScore(grade: NutriScoreGrade | null | undefined): NutriScore {
  return grade ? { kind: 'grade', letter: grade.toUpperCase() as Uppercase<NutriScoreGrade> } : { kind: 'unavailable' };
}
