/** An invitation code as a screen reader should say it: one character at a time, never as a word. */
export const spellCode = (code: string): string => Array.from(code).join(' ');
