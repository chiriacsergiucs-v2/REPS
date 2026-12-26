// True where the screen around the widgets already has a main action (edit mode's "Gata", the workouts screen's start):
// a widget's own main button is then secondary, so one primary button shows at a time.
import { createContext } from 'react';

export const QuietWidgets = createContext(false);
