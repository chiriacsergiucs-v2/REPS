// One plan's starter routine link on the phone (web: coaching/ui/PlansWithStarterLinks.tsx; Task 1042, F-066): make it,
// share it with the system sheet, remove it. The link is offered when this build has the web address.
import { starterLinkPath } from '@reps/app-core/coaching';
import { starterLinks, type CoachingPlan } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import { tStarterRoutine } from '@reps/i18n/starter-routine';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { AppText, Button, ConfirmDialog, StatusBanner, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { webRoot } from '../../platform/web-origin.ts';
import { usePlanCommand } from './plan-run.ts';

export function StarterLinkControls({
  plan,
  token,
  accountId,
  onChanged,
}: {
  plan: CoachingPlan;
  token: string | undefined;
  accountId: AccountId;
  onChanged(): void;
}) {
  const command = usePlanCommand(accountId);
  const theme = useTheme();
  const [removing, setRemoving] = useState(false);
  const named = { plan: plan.name };
  const link = webRoot === null || token === undefined ? null : `${webRoot}${starterLinkPath(token)}`;

  const create = async () => {
    const done = await command.run(
      'coaching_create_starter_link',
      plan.id,
      { planId: plan.id },
      (operationId) => starterLinks.createStarterLink({ planId: plan.id }, { operationId, accountId }),
      tStarterRoutine('starter.link.ready'),
      onChanged,
    );
    if (done) onChanged();
  };

  const remove = async () => {
    setRemoving(false);
    let already = false;
    const done = await command.run(
      'coaching_delete_starter_link',
      plan.id,
      { planId: plan.id },
      async (operationId) => {
        const result = await starterLinks.deleteStarterLink({ planId: plan.id }, { operationId, accountId });
        already = !result.ok && result.error.kind === 'not_found';
        return already ? ok({ planId: plan.id }) : result;
      },
      tStarterRoutine('starter.link.removed'),
    );
    if (!done) return;
    if (already) command.setMessage({ tone: 'info', text: tStarterRoutine('starter.link.alreadyRemoved') });
    onChanged();
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {link === null ? null : (
        <>
          <AppText variant="caption" color="muted" weight="600">
            {tStarterRoutine('starter.link.label', named)}
          </AppText>
          <AppText selectable>{link}</AppText>
          <Button
            variant="secondary"
            icon="share"
            label={tStarterRoutine('starter.link.send')}
            accessibilityLabel={tStarterRoutine('starter.link.sendNamed', named)}
            onPress={() => void Share.share({ message: link }).catch(() => undefined)}
          />
        </>
      )}
      {token === undefined && webRoot !== null ? (
        <Button
          variant="secondary"
          disabled={command.busy}
          label={tStarterRoutine('starter.link.create')}
          accessibilityLabel={tStarterRoutine('starter.link.createNamed', named)}
          onPress={() => void create()}
        />
      ) : null}
      {token === undefined ? null : (
        <Button
          variant="dangerSoft"
          disabled={command.busy}
          label={tStarterRoutine('starter.link.remove')}
          accessibilityLabel={tStarterRoutine('starter.link.removeNamed', named)}
          onPress={() => setRemoving(true)}
        />
      )}
      {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
      <ConfirmDialog
        open={removing}
        title={tStarterRoutine('starter.link.removeTitle')}
        body={tStarterRoutine('starter.link.removeBody')}
        confirmLabel={tStarterRoutine('starter.link.remove')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(false)}
      />
    </View>
  );
}
