// Romanian keys of the catalog issue report checks (Task 332, F-135) `food.catalogIssue.*`. Own table so domain work
// does not collide; merged into `ro`. All texts are proposed here, for the copy review.
export const roFoodCatalogIssue = {
  'food.catalogIssue.description.required': 'Descrie problema sau adaugă o fotografie.',
  'food.catalogIssue.description.too_long': 'Descrierea poate avea cel mult 2000 de caractere.',
  'food.catalogIssue.photos.too_many': 'Poți adăuga cel mult 4 fotografii.',
  'food.catalogIssue.photos.unsupported_type': 'Alege o fotografie JPEG, PNG sau WebP.',
  'food.catalogIssue.photos.too_large': 'O fotografie poate avea cel mult 5 MB.',
  'food.catalogIssue.photos.unreadable': 'Fotografia nu a putut fi pregătită. Alege alta.',
} as const satisfies Record<string, string>;
