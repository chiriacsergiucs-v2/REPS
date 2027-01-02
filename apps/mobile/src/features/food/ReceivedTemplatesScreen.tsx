// SCR-132 Food from the trainer (web: food/ui/ReceivedTemplatesScreen.tsx; F-044, ADR-060): the templates sent to the
// signed-in client, a preview of every value (a macro that was not entered says so, never 0, BR-008) and a save that makes
// an ordinary personal food of the client's own. One held operation id per copy (ADR-010); offline sends nothing.
import { foodTemplates, type FoodTemplate, type FoodTemplateError } from '@reps/domain-food';
import { formatDecimal, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';
import { AppText, BackControl, Button, HeroImage, Screen, Surface, TextButton, useTheme } from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { LoadingLine } from '../ui.tsx';
import { baseCommandMessage, type Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { BASIS_KEY, energyText } from './shared.ts';

function errorText(error: CommandError<FoodTemplateError>): string {
  const base = baseCommandMessage(error);
  if (base) return t(base);
  if (error.kind === 'not_found') return tS4('templates.gone');
  if (error.kind === 'stale_revision') return tS4('templates.stale');
  if (error.kind === 'invalid') return t('food.personal.invalid');
  return t('error.generic');
}

export function ReceivedTemplatesScreen() {
  const { accountId, online, zone } = useJournalContext();
  if (accountId === null) return null;
  return <Received key={accountId} accountId={accountId} online={online} zone={zone} />;
}

function Received({ accountId, online, zone }: { accountId: AccountId; online: boolean; zone: IanaZone }) {
  const theme = useTheme();
  const read = useCallback(() => foodTemplates.listReceivedTemplates({ clientId: accountId }), [accountId]);
  const [loaded, reload] = useLoad(read, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const save = async (template: FoodTemplate): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setNote({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setNote(null);
    const input = { templateId: template.id, entryZone: zone };
    const done = await runWithPending(
      pendingKey(accountId, 'food_copy_trainer_template', template.id),
      input,
      (operationId) => foodTemplates.copyTemplate(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    setNote(done.ok ? { tone: 'ok', text: tS4('received.saved') } : { tone: 'error', text: errorText(done.error) });
  };

  const amount = (value: Decimal | undefined): string => (value ? formatDecimal(value) : tS4('received.missing'));

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <Surface style={{ alignItems: 'center', gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
        <HeroImage art="alimente-de-la-antrenor" variant="banner" />
        <AppText variant="caption" color="focus" align="center">
          {tS4('received.shared')}
        </AppText>
        <AppText variant="title" accessibilityRole="header" align="center">
          {tS4('received.title')}
        </AppText>
      </Surface>
      {loaded.status === 'loading' ? <LoadingLine /> : null}
      {loaded.status === 'error' ? <RetryBlock error={loaded.error} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value.length === 0 ? (
        <AppText color="muted">{tS4('received.empty')}</AppText>
      ) : null}
      {loaded.status === 'ready'
        ? loaded.value.map((template) => (
            <Surface key={template.id} style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160 }}>
                  <AppText accessibilityRole="header">{template.name}</AppText>
                  <AppText variant="caption" color="muted">
                    {t('food.personal.rowMeta', {
                      energy: energyText(template.energyValue, template.energyUnit),
                      basis: t(BASIS_KEY[template.basis]),
                    })}
                  </AppText>
                </View>
                <Button
                  variant="secondary"
                  label={tS4('received.preview')}
                  accessibilityLabel={tS4('received.previewAccessible', { name: template.name })}
                  onPress={() => {
                    setNote(null);
                    setOpen(open === template.id ? null : template.id);
                  }}
                />
              </View>
              {open === template.id ? (
                <>
                  {[
                    [tS4('received.energy'), energyText(template.energyValue, template.energyUnit)],
                    [tS4('received.protein'), amount(template.proteinPerBasis)],
                    [tS4('received.fat'), amount(template.fatPerBasis)],
                    [tS4('received.carbohydrate'), amount(template.carbohydratePerBasis)],
                    [tS4('received.portion'), amount(template.defaultPortion)],
                  ].map(([label, value]) => (
                    <View
                      key={label}
                      accessible
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        gap: theme.spacing.space2,
                        borderBottomWidth: 1,
                        borderBottomColor: theme.colors.cardBorder,
                        paddingVertical: theme.spacing.space1,
                      }}
                    >
                      <AppText color="muted">{label as string}</AppText>
                      <AppText weight="700">{value as string}</AppText>
                    </View>
                  ))}
                  <AppText variant="caption" color="focus">
                    {tS4('received.check')}
                  </AppText>
                  <NoteLine note={note} />
                  <Button
                    icon="bookmark"
                    label={tS4('received.save')}
                    disabled={busy}
                    onPress={() => void save(template)}
                  />
                </>
              ) : null}
            </Surface>
          ))
        : null}
      {loaded.status === 'ready' ? (
        <TextButton label={tS4('received.toFoods')} onPress={foodRoutes.personalFoods} />
      ) : null}
    </Screen>
  );
}
