// What the athlete shows each trainer (Task 365): opt-in, part by part. Opting in preselects the period dates only and
// sends nothing until saved.
import { useRef, useState, type ReactElement } from 'react';
import { tHealth } from '@reps/i18n/health';
import { DEFAULT_SHARE, NOTHING_SHARED, SHARE_PARTS, sharesSomething } from '@reps/domain-health/model';
import type { CycleShare, ShareParts } from '@reps/domain-health/model';
import type { Uuid } from '@reps/shared/ids';
import { Button, Checkbox, useFocusWhenLost } from '../../../ui-kit/index.ts';

/** A connected trainer, passed in by the shell (health does not read the consent domain). */
export type CycleTrainer = { relationshipId: Uuid; name: string };

export interface CycleSharingProps {
  trainer: CycleTrainer;
  share: CycleShare | undefined;
  busy: boolean;
  onSave(parts: ShareParts, baseRevision: number): Promise<boolean>;
}

export function CycleSharing({ trainer, share, busy, onSave }: CycleSharingProps): ReactElement {
  const shared = share !== undefined && sharesSomething(share.parts);
  const [opening, setOpening] = useState(false);
  // What was ticked and not saved yet; null shows what the server holds.
  const [draft, setDraft] = useState<{ parts: ShareParts; base: number } | null>(null);
  const [noneError, setNoneError] = useState(false);
  const revision = share?.revision ?? 0;
  // Ticks made on an older version are dropped, so they cannot turn a stopped part back on.
  const parts = draft?.base === revision ? draft.parts : shared ? share.parts : DEFAULT_SHARE;
  const name = { trainer: trainer.name };

  const close = () => {
    setDraft(null);
    setOpening(false);
    setNoneError(false);
  };
  const save = (next: ShareParts) => void onSave(next, revision).then((ok) => ok && close());

  // Opening and collapsing the form remove the pressed button: the first control of the other view takes the focus.
  const box = useRef<HTMLDivElement>(null);
  useFocusWhenLost(shared || opening, () => box.current?.querySelector<HTMLElement>('input, button'));

  if (!shared && !opening) {
    return (
      <div ref={box} className="health__item">
        <p>{tHealth('health.share.off', name)}</p>
        <Button variant="secondary" onPress={() => setOpening(true)}>
          {tHealth('health.share.start', name)}
        </Button>
      </div>
    );
  }
  return (
    <div ref={box} className="health__item">
      <fieldset className="health__set">
        <legend className="field__label">{tHealth('health.share.parts', name)}</legend>
        {SHARE_PARTS.map((part) => (
          <Checkbox
            key={part}
            label={tHealth(`health.share.${part}`)}
            checked={parts[part]}
            onChange={(on) => {
              setNoneError(false);
              setDraft({ parts: { ...parts, [part]: on }, base: revision });
            }}
          />
        ))}
      </fieldset>
      <p className="field__hint">{tHealth('health.share.daysHint')}</p>
      {noneError ? (
        <p role="alert" className="field__error">
          {tHealth('health.share.chooseOne')}
        </p>
      ) : null}
      <div className="health__actions health__actions--stacked">
        <Button
          variant="primary"
          busy={busy}
          onPress={() => (sharesSomething(parts) ? save(parts) : setNoneError(true))}
        >
          {tHealth('health.share.save')}
        </Button>
        {shared ? (
          <Button variant="danger" busy={busy} onPress={() => save(NOTHING_SHARED)}>
            {tHealth('health.share.stop')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
