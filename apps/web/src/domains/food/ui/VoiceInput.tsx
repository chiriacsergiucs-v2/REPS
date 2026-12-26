// The microphone control (Task 418, PT-807; PF-015): it listens for one phrase on this device through the speech
// wrapper (Task 417) and hands the text to the field beside it, where the client fixes and confirms it. The field stays
// usable in every state. The text is never logged or stored here (QG-05).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { tLines, type FoodLinesKey } from '@reps/i18n/food-lines';
import { recogniseSpeech } from '../../../platform/speech/index.ts';
import { Button } from '../../../ui-kit/index.ts';

export interface VoiceInputProps {
  onText(text: string): void;
  /** The label of the start button. */
  label?: string;
  /** Replaced in tests. */
  recognise?: (signal: AbortSignal) => ReturnType<typeof recogniseSpeech>;
}

const listen = (signal: AbortSignal) => recogniseSpeech(undefined, signal);

export function VoiceInput({ onText, label, recognise = listen }: VoiceInputProps): ReactElement {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<FoodLinesKey | null>(null);
  const active = useRef<AbortController | null>(null);
  // Leaving the screen stops the microphone.
  useEffect(() => () => active.current?.abort(), []);

  const start = async (): Promise<void> => {
    const controller = new AbortController();
    active.current = controller;
    setListening(true);
    setProblem(null);
    const heard = await recognise(controller.signal);
    // Stopped by the client or the screen left: nothing to say.
    if (controller.signal.aborted) return;
    setListening(false);
    if (heard.ok) onText(heard.value);
    else setProblem(`food.voice.${heard.error.kind}`);
  };

  const stop = (): void => {
    active.current?.abort();
    setListening(false);
  };

  return (
    <div>
      <Button variant="secondary" onPress={() => (listening ? stop() : void start())}>
        {listening ? tLines('food.voice.stop') : (label ?? tLines('food.voice.start'))}
      </Button>
      {problem ? <p role="status">{tLines(problem)}</p> : null}
    </div>
  );
}
