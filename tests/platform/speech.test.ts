// Task 417: recogniseSpeech with a fake on-device recogniser.
import { describe, expect, test, vi } from 'vitest';
import { recogniseSpeech, type Recogniser, type RecogniserSource } from '../../apps/web/src/platform/speech/index.ts';

function fake(onStart: (r: Recogniser) => void, availability = 'available') {
  const abort = vi.fn();
  const source = function () {
    const recogniser: Recogniser = {
      lang: '',
      continuous: true,
      interimResults: true,
      processLocally: false,
      onresult: null,
      onerror: null,
      onend: null,
      start: () => onStart(recogniser),
      abort,
    };
    return recogniser;
  } as unknown as RecogniserSource;
  source.available = async () => availability;
  return { source, abort };
}
const failed = (code: string) => fake((r) => r.onerror?.({ error: code })).source;
const failure = (kind: string) => ({ ok: false, error: { kind } });

describe('Task 417 recogniseSpeech', () => {
  test('answers the recognised text', async () => {
    const { source } = fake((r) => r.onresult?.({ results: [[{ transcript: ' un măr ' }]] }));
    expect(await recogniseSpeech(source)).toEqual({ ok: true, value: 'un măr' });
  });

  test('unsupported without on-device recognition, and the microphone is not started', async () => {
    const start = vi.fn();
    expect(await recogniseSpeech(fake(start, 'downloadable').source)).toEqual(failure('unsupported'));
    expect(await recogniseSpeech(null)).toEqual(failure('unsupported'));
    expect(start).not.toHaveBeenCalled();
  });

  test('denied and failed are typed', async () => {
    expect(await recogniseSpeech(failed('not-allowed'))).toEqual(failure('denied'));
    expect(await recogniseSpeech(failed('network'))).toEqual(failure('failed'));
    expect(await recogniseSpeech(fake((r) => r.onend?.()).source)).toEqual(failure('failed'));
  });

  test('abort stops the recogniser and answers failed', async () => {
    const controller = new AbortController();
    const { source, abort } = fake(() => controller.abort());
    expect(await recogniseSpeech(source, controller.signal)).toEqual(failure('failed'));
    expect(abort).toHaveBeenCalled();
  });
});
