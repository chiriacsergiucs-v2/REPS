// Speech recognition (Task 417, PF-015 Voice logging): a technical service with no business rule. It listens for one
// phrase through the browser's SpeechRecognition and only ever on this device: unless the browser can require local
// processing and says the Romanian language pack is ready for it, the answer is `unsupported` and the microphone is
// never started, so no audio is sent anywhere (EN-5, QG-08). It never installs a language pack. The recognised text is
// returned as a value: never logged, never stored (QG-05). Failures are typed values, never exceptions (ADR-012, QG-15).
import { err, ok, type Result } from '@reps/shared/result';

const LANGUAGE = 'ro-RO';

/** Why there is no text. `unsupported`: no on-device recognition for Romanian here; `denied`: microphone refused;
 * `failed`: nothing was recognised, the caller gave up, or the recogniser failed. */
export type SpeechError = { kind: 'unsupported' | 'denied' | 'failed' };

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };

// The part of the browser's SpeechRecognition used here (not in the TypeScript DOM lib).
export type Recogniser = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

/** The constructor and its on-device availability check, so a test can hand in a fake recogniser. */
export type RecogniserSource = {
  new (): Recogniser;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

function browserSource(): RecogniserSource | null {
  const scope = globalThis as { SpeechRecognition?: RecogniserSource; webkitSpeechRecognition?: RecogniserSource };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

// A recogniser that is bound to this device, or `null`. A browser without `processLocally` would accept the assignment
// as a plain property and still send the audio to its service, so the property must exist before it is set.
async function localRecogniser(source: RecogniserSource | null): Promise<Recogniser | null> {
  if (!source || typeof source.available !== 'function') return null;
  try {
    if ((await source.available({ langs: [LANGUAGE], processLocally: true })) !== 'available') return null;
    const recogniser = new source();
    if (!('processLocally' in recogniser)) return null;
    recogniser.processLocally = true;
    return recogniser.processLocally ? recogniser : null;
  } catch {
    return null;
  }
}

function failureOf(code: string): SpeechError {
  if (code === 'not-allowed' || code === 'service-not-allowed') return { kind: 'denied' };
  if (code === 'language-not-supported') return { kind: 'unsupported' };
  return { kind: 'failed' };
}

/** Listens for one Romanian phrase on this device. Aborting the signal stops the microphone and answers `failed`. */
export async function recogniseSpeech(
  source: RecogniserSource | null = browserSource(),
  signal?: AbortSignal,
): Promise<Result<string, SpeechError>> {
  const recogniser = await localRecogniser(source);
  if (!recogniser) return err({ kind: 'unsupported' });
  if (signal?.aborted) return err({ kind: 'failed' });

  return new Promise((resolve) => {
    const settle = (result: Result<string, SpeechError>): void => {
      recogniser.onresult = recogniser.onerror = recogniser.onend = null;
      signal?.removeEventListener('abort', giveUp);
      resolve(result);
    };
    const giveUp = (): void => {
      settle(err({ kind: 'failed' }));
      recogniser.abort();
    };

    recogniser.lang = LANGUAGE;
    recogniser.continuous = false;
    recogniser.interimResults = false;
    recogniser.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript.trim();
      settle(text ? ok(text) : err({ kind: 'failed' }));
    };
    recogniser.onerror = (event) => settle(err(failureOf(event.error)));
    recogniser.onend = () => settle(err({ kind: 'failed' }));
    signal?.addEventListener('abort', giveUp);
    try {
      recogniser.start();
    } catch {
      settle(err({ kind: 'failed' }));
    }
  });
}
