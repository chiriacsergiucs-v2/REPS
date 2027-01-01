// The top bar's place for the screen's "Înapoi" (ADR-062): the shell provides the element, BackControl draws into it.
import { createContext } from 'react';

export const BackSlotContext = createContext<HTMLElement | null>(null);
