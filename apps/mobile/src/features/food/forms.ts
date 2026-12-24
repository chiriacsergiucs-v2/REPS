// What the food forms of Task 896 share: the command messages (one rule with the web, @reps/i18n/food-keys) and the note.
export { baseCommandMessage } from '@reps/i18n/food-keys';

export type Note = { tone: 'ok' | 'error'; text: string };
