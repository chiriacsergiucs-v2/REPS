import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { copy } from '../../docs/research/dashboard/app/src/copy.ts';
import { planningCopy } from '../../docs/research/dashboard/app/src/planningCopy.ts';
import { progressCopy } from '../../docs/research/dashboard/app/src/progressCopy.ts';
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

  it('WS-T-13 labels every planning key in Romanian and English, export selection included', () => {
    const flat = (value: object): string[] =>
      Object.entries(value).flatMap(([key, text]) =>
        typeof text === 'object' && text ? flat(text).map((inner) => `${key}.${inner}`) : [key],
      );
    expect(flat(planningCopy.ro).sort()).toEqual(flat(planningCopy.en).sort());
    for (const lang of ['ro', 'en'] as const) {
      for (const key of [
        'exportSelect',
        'selectAll',
        'selectNone',
        'exportNoneSelected',
        'confirmedOutcome',
      ] as const) {
        expect(planningCopy[lang][key].trim()).not.toBe('');
      }
    }
  });

  it('WS-T-19 routes the read-only progress view inside Workspace and labels every key in Romanian and English', () => {
    expect(app).toContain("path === '/workspace/progress') view = <Progress />");
    expect(Object.keys(progressCopy.ro).sort()).toEqual(Object.keys(progressCopy.en).sort());
    for (const lang of ['ro', 'en'] as const) {
      for (const value of Object.values(progressCopy[lang])) expect(value.trim()).not.toBe('');
    }
    expect(progressCopy.ro.title).toBe('Progres verificat');
  });

  it('the Decisions lead text names the browser only when private planning is not configured', () => {
    for (const lang of ['ro', 'en'] as const) {
      expect(copy(lang, 'decLeadPlanning')).not.toBe(copy(lang, 'decLead'));
    }
    expect(copy('en', 'decLead')).toContain('stays in this browser only');
    expect(copy('en', 'decLeadPlanning')).toContain("owner's private planning store");
    expect(copy('en', 'decLeadPlanning')).not.toMatch(/browser only|Export the file/);
    expect(copy('ro', 'decLeadPlanning')).toContain('spațiul privat de planificare');
    expect(copy('ro', 'decLeadPlanning')).not.toMatch(/doar în acest browser|Exportă fișierul/);
  });
});
