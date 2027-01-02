// Where the launch intro is (Task 1076), for the screen under it: `playing` covers the app, `over` has just uncovered it,
// `none` was never shown (Reduce Motion). The root layout sets it; the welcome screen starts its own movement from it.
import { createContext } from 'react';

export type IntroState = 'playing' | 'over' | 'none';

export const IntroContext = createContext<IntroState>('none');
