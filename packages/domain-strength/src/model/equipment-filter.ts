// Equipment filter (Task 293, PF-119; contract C-ST-42): keeps the exercises that can be done with the equipment of a
// place. Pure, no tagging of exercises and no screen. Imports nothing (EN-4: only the shared kernel is allowed).

/** The part of an exercise the filter reads: `equipmentNeeded` is the tag list of `exercises.equipment_needed` (Task 292). */
export type EquipmentTagged = { equipmentNeeded?: ReadonlyArray<string> | null };

/**
 * The exercises whose needed equipment is a subset of the place's equipment, in their given order. An exercise with no
 * equipment data (a missing or an empty list) is kept, so an exercise nobody has tagged never disappears silently
 * (Question 18: no content is seeded). Tags are compared as stored, exactly; nothing is inferred or normalised.
 */
export function filterByEquipment<T extends EquipmentTagged>(
  exercises: ReadonlyArray<T>,
  locationEquipment: ReadonlyArray<string>,
): T[] {
  const available = new Set(locationEquipment);
  return exercises.filter((e) => {
    const needed = e.equipmentNeeded;
    return needed === undefined || needed === null || needed.every((tag) => available.has(tag));
  });
}
