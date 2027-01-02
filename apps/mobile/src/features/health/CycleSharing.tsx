// What the athlete shows each trainer (Task 365; native counterpart of the web CycleSharing): opt-in, part by part.
// Opting in preselects the period dates only and sends nothing until saved.
import { DEFAULT_SHARE, NOTHING_SHARED, SHARE_PARTS, sharesSomething } from '@reps/domain-health';
import type { CycleShare, ShareParts } from '@reps/domain-health';
import { tHealth } from '@reps/i18n/health';
import type { Uuid } from '@reps/shared/ids';
import { AppText, Button, Checkbox, ErrorCaption, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';

/** A connected trainer, passed in by the route (health does not read the consent domain). */
export type CycleTrainer = { relationshipId: Uuid; name: string };

export interface CycleSharingProps {
  trainer: CycleTrainer;
  share: CycleShare | undefined;
  busy: boolean;
  onSave(parts: ShareParts, baseRevision: number): Promise<boolean>;
}

export function CycleSharing({ trainer, share, busy, onSave }: CycleSharingProps) {
  const theme = useTheme();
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

  if (!shared && !opening) {
    return (
      <View style={{ gap: theme.spacing.space2 }}>
        <AppText>{tHealth('health.share.off', name)}</AppText>
        <Button variant="secondary" label={tHealth('health.share.start', name)} onPress={() => setOpening(true)} />
      </View>
    );
  }
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{tHealth('health.share.parts', name)}</AppText>
      {SHARE_PARTS.map((part) => (
        <Checkbox
          key={part}
          label={tHealth(`health.share.${part}`)}
          accessibilityLabel={[trainer.name, tHealth(`health.share.${part}`)].join(': ')}
          checked={parts[part]}
          onChange={(on) => {
            setNoneError(false);
            setDraft({ parts: { ...parts, [part]: on }, base: revision });
          }}
        />
      ))}
      <AppText variant="caption" color="muted">
        {tHealth('health.share.daysHint')}
      </AppText>
      {noneError ? <ErrorCaption text={tHealth('health.share.chooseOne')} /> : null}
      <View style={{ gap: theme.spacing.space2 }}>
        <Button
          label={tHealth('health.share.save')}
          disabled={busy}
          onPress={() => (sharesSomething(parts) ? save(parts) : setNoneError(true))}
        />
        {shared ? (
          <Button
            variant="danger"
            label={tHealth('health.share.stop')}
            disabled={busy}
            onPress={() => save(NOTHING_SHARED)}
          />
        ) : null}
      </View>
    </View>
  );
}
