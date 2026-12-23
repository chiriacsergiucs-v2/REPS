// Task 740: the picked CSV's own bytes go through decodeCsvText and the SHA-256 fingerprint as the web's chosen file does
// (AC 1, Question 761), and each export is handed over as a .csv file named by formatExportCsv or formatFoodExportCsv,
// not as text (AC 2). The Expo modules are mocked; the device run is Tasks 744 and 747.
import type { CivilDate } from '@reps/shared/time';
import { decodeCsvText, formatExportCsv, resetWizard, wizardState, type ExportHeaders } from '@reps/domain-transfer';

type Written = { uri: string; created: boolean; content: string | null };
const mockWritten: Written[] = [];
const mockReadBytes = new Map<string, Uint8Array>();

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    record: Written;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
      this.record = { uri: this.uri, created: false, content: null };
    }
    async bytes(): Promise<Uint8Array> {
      const found = mockReadBytes.get(this.uri);
      if (!found) throw new Error('no such file');
      return found;
    }
    create(): void {
      this.record.created = true;
      mockWritten.push(this.record);
    }
    writeSync(content: string): void {
      this.record.content = content;
    }
  }
  return { File, Paths: { cache: { uri: 'file:///cache' } } };
});

const picker = jest.requireMock<{ getDocumentAsync: jest.Mock }>('expo-document-picker');
const sharing = jest.requireMock<{ isAvailableAsync: jest.Mock; shareAsync: jest.Mock }>('expo-sharing');

import { pickCsvFile, shareCsvFile } from '../../src/platform/files.ts';
import { applyCsvBytes } from '../../src/features/transfer/csv-file.ts';

// Reference digests from node:crypto (createHash('sha256')) for the two byte strings below, computed once in the Task 740
// session; the app's own sha256Hex must give the same value, as the web's crypto.subtle digest does.
const SHA256_FILE = 'eaffb155a0aabdd118638c4b0c10aef33aec9000810d3de340a2711122bee001';
const SHA256_BOM = '4baf8d035fbc583379d998ac9ed3d18276d308ee43cf945ee88d0c54cca33992';

beforeEach(() => {
  mockWritten.length = 0;
  mockReadBytes.clear();
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetWizard();
});

describe('import step 1: pick a CSV file', () => {
  it('reads the picked file and puts its decoded text and the SHA-256 of its bytes on the wizard', async () => {
    const bytes = new TextEncoder().encode('data;exercițiu;kg\r\n12.03.2026;Genuflexiuni;82,5\r\n');
    mockReadBytes.set('file:///cache/antrenamente.csv', bytes);
    picker.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ name: 'antrenamente.csv', uri: 'file:///cache/antrenamente.csv' }],
    });

    const picked = await pickCsvFile();
    if (picked === null || picked === 'unreadable') throw new Error('expected a picked file');
    expect(picked.name).toBe('antrenamente.csv');
    expect(applyCsvBytes(picked.name, picked.bytes)).toBe(true);

    const decoded = decodeCsvText(bytes);
    expect(decoded.ok && wizardState().file).toEqual({
      name: 'antrenamente.csv',
      text: decoded.ok ? decoded.value : null,
      fingerprint: SHA256_FILE,
    });
    expect(wizardState().unreadable).toBe(false);
  });

  it('fingerprints the bytes of the file as they are, a byte-order mark included', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('a,b\n1,2\n')]);
    expect(applyCsvBytes('cu-bom.csv', bytes)).toBe(true);
    expect(wizardState().file?.fingerprint).toBe(SHA256_BOM);
    expect(wizardState().file?.text).toBe('a,b\n1,2\n');
  });

  it('marks a file that is not UTF-8 text unreadable and keeps no file', () => {
    expect(applyCsvBytes('foaie.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(false);
    expect(wizardState().file).toBeNull();
    expect(wizardState().unreadable).toBe(true);
  });

  it('resolves null when the person cancels the picker', async () => {
    picker.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    await expect(pickCsvFile()).resolves.toBeNull();
  });

  it("resolves 'unreadable' when the picked file cannot be read", async () => {
    picker.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ name: 'x.csv', uri: 'file:///gone.csv' }],
    });
    await expect(pickCsvFile()).resolves.toBe('unreadable');
  });
});

describe('export: hand over a .csv file', () => {
  const headers: ExportHeaders = {
    sessionId: 'Sesiune',
    workoutDate: 'Data',
    exercise: 'Exercițiu',
    setOrder: 'Set',
    load: 'Greutate',
    unit: 'Unitate',
    reps: 'Repetări',
  };

  it('writes the CSV to a file named by formatExportCsv and shares that file as text/csv', async () => {
    sharing.isAvailableAsync.mockResolvedValue(true);
    sharing.shareAsync.mockResolvedValue(undefined);
    const csv = formatExportCsv([], headers, '2026-12-18' as CivilDate);

    await expect(shareCsvFile(csv)).resolves.toBe(true);

    expect(csv.fileName).toMatch(/\.csv$/);
    expect(mockWritten).toEqual([{ uri: `file:///cache/${csv.fileName}`, created: true, content: csv.text }]);
    expect(sharing.shareAsync).toHaveBeenCalledWith(`file:///cache/${csv.fileName}`, {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
      dialogTitle: csv.fileName,
    });
  });

  it('shares the journal export as application/json (Task 908)', async () => {
    sharing.isAvailableAsync.mockResolvedValue(true);
    sharing.shareAsync.mockResolvedValue(undefined);
    const fileName = 'reps-jurnal-2026-12-18.json';

    await expect(shareCsvFile({ fileName, text: '{}\n' })).resolves.toBe(true);

    expect(mockWritten).toEqual([{ uri: `file:///cache/${fileName}`, created: true, content: '{}\n' }]);
    expect(sharing.shareAsync).toHaveBeenCalledWith(`file:///cache/${fileName}`, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: fileName,
    });
  });

  it('resolves false and writes nothing when the device cannot share', async () => {
    sharing.isAvailableAsync.mockResolvedValue(false);
    await expect(shareCsvFile({ fileName: 'reps-antrenamente-2026-12-18.csv', text: 'a\r\n' })).resolves.toBe(false);
    expect(mockWritten).toEqual([]);
    expect(sharing.shareAsync).not.toHaveBeenCalled();
  });
});
