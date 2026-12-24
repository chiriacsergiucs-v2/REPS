// Keys of the display preferences kept in localStorage per account, shared by the screen that writes one and sign-out.

/** The chosen training place (F-052, SCR-110): an id of the person's own, removed at sign-out. */
export const trainingPlaceKey = (accountId: string): string => `reps.trainingPlace.${accountId}`;
