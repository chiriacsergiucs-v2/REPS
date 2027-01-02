// SCR-132 Trainer food templates (trainer; F-044, ADR-060; web: food/ui/TrainerTemplatesScreen.tsx): write one food per
// 100 g, 100 mL or serving and send it to chosen accepted clients; unsending or deleting takes it away, and a copy a client
// saved stays. A send gives the trainer no journal access. Nothing is preselected (D-301, D-302) and nothing is clamped
// (QG-15). The database decides every read and write (ADR-009). Nothing typed is logged (QG-05).
import { EMPTY_PERSONAL_FOOD, PERSONAL_FOOD_BASES } from '@reps/app-core/food-forms';
import {
  foodTemplates,
  validatePersonalFood,
  type FoodTemplate,
  type FoodTemplateError,
  type FoodTemplateInput,
  type PersonalFoodDraft,
  type PersonalFoodField,
} from '@reps/domain-food';
import { t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tS4, type ScreensS4Key } from '@reps/i18n/screens-s4';
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  HeroImage,
  Screen,
  StatusBanner,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError, type CommandName } from '../../platform/journal.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useLoad, type Load } from '../useLoad.ts';
import { BASIS_KEY, energyText, UNIT_KEY, UNITS } from './shared.ts';

export type Client = { id: AccountId; label: string };
type Message = { tone: 'info' | 'error'; text: string };

function errorText(error: CommandError<FoodTemplateError>): string {
  const base = baseCommandMessage(error, 'state.unconfirmed');
  if (base) return t(base);
  if (error.kind === 'not_found') return tS4('templates.gone');
  if (error.kind === 'stale_revision') return tS4('templates.stale');
  if (error.kind === 'invalid') return t('food.personal.invalid');
  return t('error.generic');
}

/** One command at a time, one operation id per intent while the answer is unknown (ADR-010), the outcome as text. */
function useTemplateCommand(accountId: AccountId | null, online: boolean) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const run = async <T,>(
    name: CommandName,
    key: string,
    input: unknown,
    send: (operationId: OperationId) => Promise<Result<T, CommandError<FoodTemplateError>>>,
    okKey: ScreensS4Key,
    onOutdated?: () => void,
  ): Promise<boolean> => {
    if (inFlight.current || accountId === null) return false;
    if (!online) {
      setMessage({ tone: 'error', text: t('error.offlineWrite') });
      return false;
    }
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, name, key), input, send);
    inFlight.current = false;
    setBusy(false);
    if (!done.ok && (done.error.kind === 'stale_revision' || done.error.kind === 'not_found')) onOutdated?.();
    setMessage(done.ok ? { tone: 'info', text: tS4(okKey) } : { tone: 'error', text: errorText(done.error) });
    return done.ok;
  };
  return { busy, message, setMessage, run };
}

export function TrainerTemplatesScreen({
  accountId,
  clients,
  reloadClients,
}: {
  accountId: AccountId;
  /** The accepted clients of the signed-in trainer, read by the route (EN-1: food imports no consent). */
  clients: Load<Client[], { kind: string }>;
  reloadClients: () => void;
}) {
  const { online } = useJournalContext();
  const theme = useTheme();
  const readOwn = useCallback(async () => foodTemplates.listOwnTemplates({ trainerId: accountId }), [accountId]);
  const readSends = useCallback(async () => foodTemplates.listSends({ trainerId: accountId }), [accountId]);
  const [own, reload] = useLoad(readOwn, { key: accountId });
  const [sends, reloadSends] = useLoad(readSends, { key: accountId });
  // The template being edited; 'new' for a create; null while the form is closed.
  const [editing, setEditing] = useState<FoodTemplate | 'new' | null>(null);
  const [removing, setRemoving] = useState<FoodTemplate | null>(null);
  const [dirty, setDirty] = useState(false);
  const command = useTemplateCommand(accountId, online);
  useConfirmLeave(editing !== null && dirty);

  const toggle = async (template: FoodTemplate, clientId: AccountId, send: boolean): Promise<void> => {
    const input = { templateId: template.id, clientId };
    const done = await command.run(
      send ? 'food_send_trainer_template' : 'food_unsend_trainer_template',
      `${template.id}:${clientId}`,
      input,
      (operationId) =>
        send
          ? foodTemplates.sendTemplate(input, { operationId, accountId })
          : foodTemplates.unsendTemplate(input, { operationId, accountId }),
      send ? 'templates.sent' : 'templates.unsent',
      reloadSends,
    );
    if (done) reloadSends();
  };

  const open = (next: FoodTemplate | 'new' | null): void => {
    command.setMessage(null);
    setDirty(false);
    setEditing(next);
  };

  /** Another row's form replaces the open one: typed input is dropped only on a yes. */
  const openAsking = (next: FoodTemplate): void => {
    if (editing !== null && editing !== 'new' && editing.id === next.id) return;
    if (editing !== null && dirty) return confirmDiscard(() => open(next));
    open(next);
  };

  const remove = async (template: FoodTemplate): Promise<void> => {
    setRemoving(null);
    const input = { templateId: template.id };
    const done = await command.run(
      'food_delete_trainer_template',
      template.id,
      input,
      (operationId) => foodTemplates.deleteTemplate(input, { operationId, accountId }),
      'templates.deleted',
      reload,
    );
    if (!done) return;
    // The form of the deleted template closes with it: saving it could only answer "gone".
    setEditing((now) => (now !== null && now !== 'new' && now.id === template.id ? null : now));
    reload();
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="sabloane-trimise" variant="thumb" />
        <AppText variant="title" accessibilityRole="header" shrink>
          {tS4('templates.title')}
        </AppText>
      </View>
      {own.status === 'loading' || clients.status === 'loading' ? <LoadingLine /> : null}
      {own.status === 'error' ? <RetryBlock error={own.error} onRetry={reload} /> : null}
      {sends.status === 'error' ? <RetryBlock error={sends.error} onRetry={reloadSends} /> : null}
      {clients.status === 'error' ? <RetryBlock error={clients.error} onRetry={reloadClients} /> : null}
      {own.status === 'ready' && own.value.length === 0 ? (
        <AppText color="muted">{tS4('templates.empty')}</AppText>
      ) : null}
      {own.status === 'ready'
        ? own.value.map((template) => (
            <Card key={template.id} title={template.name}>
              <AppText color="muted">
                {t('food.personal.rowMeta', {
                  energy: energyText(template.energyValue, template.energyUnit),
                  basis: t(BASIS_KEY[template.basis]),
                })}
              </AppText>
              {/* Unread sends are not "sent to nobody": the boxes wait for the reads (QG-15). */}
              {sends.status === 'ready' && clients.status === 'ready' ? (
                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.cardBorder,
                    paddingTop: theme.spacing.space2,
                  }}
                >
                  <AppText variant="caption" color="muted" weight="600">
                    {tS4('templates.sendTo')}
                  </AppText>
                  {clients.value.length === 0 ? <AppText>{tS4('templates.noClients')}</AppText> : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.spacing.space4 }}>
                    {clients.value.map((client) => (
                      <Checkbox
                        key={client.id}
                        label={client.label}
                        accessibilityLabel={[client.label, template.name].join(', ')}
                        disabled={command.busy}
                        checked={sends.value.some((s) => s.templateId === template.id && s.clientId === client.id)}
                        onChange={(send) => void toggle(template, client.id, send)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="secondary"
                    label={tS4('templates.edit')}
                    accessibilityLabel={tS4('templates.editAccessible', { name: template.name })}
                    onPress={() => openAsking(template)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    variant="dangerSoft"
                    label={tS4('templates.delete')}
                    accessibilityLabel={tS4('templates.deleteAccessible', { name: template.name })}
                    onPress={() => setRemoving(template)}
                  />
                </View>
              </View>
            </Card>
          ))
        : null}
      {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
      {editing === null ? (
        <Button icon="plus" label={tS4('templates.formNew')} onPress={() => open('new')} />
      ) : (
        <TemplateForm
          key={editing === 'new' ? 'new' : editing.id}
          template={editing === 'new' ? null : editing}
          accountId={accountId}
          online={online}
          onClose={() => open(null)}
          onDirty={setDirty}
          onOutdated={reload}
          onSaved={() => {
            open(null);
            command.setMessage({ tone: 'info', text: tS4('templates.saved') });
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={tS4('templates.deleteTitle')}
        body={tS4('templates.deleteBody')}
        confirmLabel={tS4('templates.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
}

type Draft = PersonalFoodDraft & { portion: string };

const typed = (value: string | undefined): string => value?.replace('.', ',') ?? '';
const draftOf = (template: FoodTemplate | null): Draft =>
  template
    ? {
        ...EMPTY_PERSONAL_FOOD,
        name: template.name,
        basis: template.basis,
        energyUnit: template.energyUnit,
        energyValue: typed(template.energyValue),
        proteinPerBasis: typed(template.proteinPerBasis),
        fatPerBasis: typed(template.fatPerBasis),
        carbohydratePerBasis: typed(template.carbohydratePerBasis),
        portion: typed(template.defaultPortion),
      }
    : { ...EMPTY_PERSONAL_FOOD, portion: '' };

type Errors = Partial<Record<PersonalFoodField | 'portion', string>>;

function TemplateForm({
  template,
  accountId,
  online,
  onClose,
  onSaved,
  onDirty,
  onOutdated,
}: {
  template: FoodTemplate | null;
  accountId: AccountId;
  online: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDirty: (dirty: boolean) => void;
  onOutdated: () => void;
}) {
  const theme = useTheme();
  const [initial] = useState(() => draftOf(template));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const command = useTemplateCommand(accountId, online);
  const update = (next: Partial<Draft>): void => {
    const value = { ...draft, ...next };
    setDraft(value);
    onDirty(JSON.stringify(value) !== JSON.stringify(initial));
  };
  const error = (field: keyof Errors): { errorText?: string } => (errors[field] ? { errorText: errors[field] } : {});

  const submit = async (): Promise<void> => {
    const { portion, ...food } = draft;
    const checked = validatePersonalFood(food);
    const found: Errors = {};
    if (!checked.ok) for (const p of checked.error) found[p.field] = t(p.messageKey);
    let defaultPortion: Decimal | undefined;
    if (portion.trim() !== '') {
      const parsed = parseDecimalRo(portion);
      if (parsed.ok && !parsed.value.startsWith('-') && parsed.value !== '0') defaultPortion = parsed.value;
      else found.portion = tS4('templates.portionError');
    }
    setErrors(found);
    if (!checked.ok || Object.keys(found).length > 0) {
      command.setMessage({ tone: 'error', text: t('food.personal.invalid') });
      return;
    }
    const input: FoodTemplateInput = {
      ...checked.value,
      ...(defaultPortion ? { defaultPortion } : {}),
      ...(template ? { templateId: template.id, baseRevision: template.revision } : {}),
    };
    const done = await command.run(
      'food_save_trainer_template',
      template?.id ?? 'new',
      input,
      (operationId) => foodTemplates.saveTemplate(input, { operationId, accountId }),
      'templates.saved',
      onOutdated,
    );
    if (done) onSaved();
  };

  const number = (
    field: 'energyValue' | 'proteinPerBasis' | 'fatPerBasis' | 'carbohydratePerBasis' | 'portion',
    label: string,
  ) => (
    <TextField
      label={label}
      value={draft[field] ?? ''}
      keyboardType="decimal-pad"
      onChangeText={(value) => update({ [field]: value })}
      {...error(field)}
    />
  );

  return (
    <Card title={tS4(template ? 'templates.formEdit' : 'templates.formNew')}>
      <TextField
        label={t('food.personal.name')}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        {...error('name')}
      />
      <ChoiceGroup
        layout="chips"
        legend={t('food.personal.basis')}
        value={draft.basis}
        options={PERSONAL_FOOD_BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
        onChange={(basis) => update({ basis })}
        {...error('basis')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        <View style={{ flexGrow: 1, flexBasis: 140 }}>{number('energyValue', t('food.personal.energyValue'))}</View>
        <View style={{ flexGrow: 1, flexBasis: 140 }}>
          <ChoiceGroup
            layout="segmented"
            legend={t('food.personal.energyUnit')}
            value={draft.energyUnit}
            options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
            onChange={(energyUnit) => update({ energyUnit })}
            {...error('energyUnit')}
          />
        </View>
      </View>
      {number('proteinPerBasis', t('food.personal.protein'))}
      {number('fatPerBasis', t('food.personal.fat'))}
      {number('carbohydratePerBasis', t('food.personal.carbohydrate'))}
      {number('portion', tS4('templates.portion'))}
      {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
      <Button label={tS4('templates.save')} disabled={command.busy} onPress={() => void submit()} />
      <Button variant="secondary" label={tS4('templates.cancel')} onPress={onClose} />
    </Card>
  );
}
