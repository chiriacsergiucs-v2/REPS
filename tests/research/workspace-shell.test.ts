import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { copy } from '../../docs/research/dashboard/app/src/copy.ts';
import { workspaceCopy } from '../../docs/research/dashboard/app/src/workspaceCopy.ts';

const app = readFileSync('docs/research/dashboard/app/src/App.tsx', 'utf8');

describe('WS-06 Workspace shell', () => {
  it('WS-T-06-01 routes the seventh section and keeps the six existing ones', () => {
    for (const path of ['/', '/competitori', '/propuneri', '/drum', '/decizii', '/incredere', '/workspace']) {
      expect(app).toContain(`['${path}', 'nav`);
    }
    expect(app).toContain("path === '/workspace') view = <Workspace />");
  });

  it('WS-T-06-02 labels every Workspace key in Romanian and English', () => {
    expect(copy('ro', 'navWorkspace')).toBe('Spațiu de lucru');
    expect(copy('en', 'navWorkspace')).not.toBe('');
    expect(Object.keys(workspaceCopy.ro).sort()).toEqual(Object.keys(workspaceCopy.en).sort());
    for (const lang of ['ro', 'en'] as const) {
      for (const value of Object.values(workspaceCopy[lang])) expect(String(value).trim()).not.toBe('');
    }
  });
});
