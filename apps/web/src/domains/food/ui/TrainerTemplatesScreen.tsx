// SCR-132 Trainer food templates (trainer; Task 1033, F-044, ADR-060): write one food per 100 g or 100 mL and send it to
// chosen accepted clients; unsending or deleting takes it away, and a copy a client saved stays. A send gives the trainer
// no journal access. Nothing is preselected (D-301, D-302) and nothing is clamped (QG-15). All text through t() and tS4.
import { EMPTY_PERSONAL_FOOD, PERSONAL_FOOD_BASES } from '@reps/app-core/food-forms';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import { validatePersonalFood, type PersonalFoodDraft, type PersonalFoodField } from '@reps/domain-food/model';
import type { FoodTemplate, FoodTemplateInput, FoodTemplates } from '@reps/domain-food';
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  CommandMessage,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  EmptyState,
  focusFirstInvalid,
  LoadingState,
  NumberField,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useDiscardGuard,
  useFocusAfterRemoval,
  useFocusWhenLost,
  useLoad,
  HeroImage,
} from '../../../ui-kit/index.ts';
import { useTemplateCommand } from './template-run.ts';
import { BASIS_KEY, energyText, UNIT_KEY, UNITS } from './shared.ts';
import './food.css';

export interface TrainerTemplatesScreenProps {
  templates: FoodTemplates;
  accountId: AccountId;
  /** The accepted clients of the signed-in trainer. */
  clients: ReadonlyArray<{ id: AccountId; label: string }>;
}

export function TrainerTemplatesScreen({ templates, accountId, clients }: TrainerTemplatesScreenProps): ReactElement {
  const readOwn = useCallback(() => templates.listOwnTemplates({ trainerId: accountId }), [templates, accountId]);
  const readSends = useCallback(() => templates.listSends({ trainerId: accountId }), [templates, accountId]);
  const [own, reload] = useLoad(readOwn);
  const [sends, reloadSends] = useLoad(readSends);
  // The template being edited; 'new' for a create; null while the form is closed.
  const [editing, setEditing] = useState<FoodTemplate | 'new' | null>(null);
  const [removing, setRemoving] = useState<FoodTemplate | null>(null);
  // The open form has typed changes; `switching` is the row asked for meanwhile.
  const [dirty, setDirty] = useState(false);
  const [switching, setSwitching] = useState<FoodTemplate | null>(null);
  const command = useTemplateCommand(accountId);
  // A closed form or a deleted row takes the focused control with it.
  const newButton = useRef<HTMLButtonElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  useFocusWhenLost(editing === null, () => newButton.current);

  const toggle = async (template: FoodTemplate, clientId: AccountId, send: boolean): Promise<void> => {
    const input = { templateId: template.id, clientId };
    const done = await command.run(
      send ? 'food_send_trainer_template' : 'food_unsend_trainer_template',
      `${template.id}:${clientId}`,
      input,
      (operationId) =>
        send
          ? templates.sendTemplate(input, { operationId, accountId })
          : templates.unsendTemplate(input, { operationId, accountId }),
      tS4(send ? 'templates.sent' : 'templates.unsent'),
      reloadSends,
    );
    if (done) reloadSends();
  };

  /** Another row's form replaces the open one: typed input is dropped only on a yes. */
  const openAsking = (next: FoodTemplate): void => {
    // The open row again keeps its form: a reread row must not give typed text a newer revision unseen.
    if (editing !== null && editing !== 'new' && editing.id === next.id) return;
    if (editing !== null && dirty) return setSwitching(next);
    command.setMessage(null);
    setEditing(next);
  };

  const remove = async (): Promise<void> => {
    const template = removing;
    if (!template) return;
    setRemoving(null);
    watchRemoval(
      document.querySelector(`[data-row="${template.id}"]`),
      () => newButton.current ?? document.querySelector<HTMLElement>('.screen__title'),
    );
    const input = { templateId: template.id };
    const done = await command.run(
      'food_delete_trainer_template',
      template.id,
      input,
      (operationId) => templates.deleteTemplate(input, { operationId, accountId }),
      tS4('templates.deleted'),
      reload,
    );
    if (!done) return;
    // The form of the deleted template closes with it: saving it could only answer "gone".
    setEditing((open) => (open !== null && open !== 'new' && open.id === template.id ? null : open));
    reload();
  };

  return (
    <div className="screen food">
      <div className="screen-header b5-head">
        <HeroImage art="sabloane-trimise" variant="thumb" />
        <ScreenTitle>{tS4('templates.title')}</ScreenTitle>
      </div>
      {own.status === 'loading' ? <LoadingState rows={3} /> : null}
      {own.status === 'error' ? <ReadError text={readFailureText(own.error)} onRetry={reload} /> : null}
      {sends.status === 'error' ? <ReadError text={readFailureText(sends.error)} onRetry={reloadSends} /> : null}
      {own.status === 'ready' && own.value.length === 0 ? <EmptyState text={tS4('templates.empty')} /> : null}
      {own.status === 'ready' && own.value.length > 0 ? (
        <ul className="b5-cards">
          {own.value.map((template) => (
            <li key={template.id} data-row={template.id} className="card b5-template">
              <span className="card__title">{template.name}</span>
              <span className="food__meta">
                {t('food.personal.rowMeta', {
                  energy: energyText(template.energyValue, template.energyUnit),
                  basis: t(BASIS_KEY[template.basis]),
                })}
              </span>
              {/* Unread sends are not "sent to nobody": the boxes wait for the read (QG-15). */}
              {sends.status === 'ready' ? (
                <fieldset className="b5-sends">
                  <legend className="field__label">{tS4('templates.sendTo')}</legend>
                  {clients.length === 0 ? <p>{tS4('templates.noClients')}</p> : null}
                  {clients.map((client) => (
                    <Checkbox
                      key={client.id}
                      label={client.label}
                      accessibleName={[client.label, template.name].join(', ')}
                      locked={command.busy}
                      checked={sends.value.some((s) => s.templateId === template.id && s.clientId === client.id)}
                      onChange={(send) => void toggle(template, client.id, send)}
                    />
                  ))}
                </fieldset>
              ) : null}
              <div className="b5-pair">
                <Button
                  variant="secondary"
                  accessibleName={tS4('templates.editAccessible', { name: template.name })}
                  onPress={() => {
                    openAsking(template);
                  }}
                >
                  {tS4('templates.edit')}
                </Button>
                <Button
                  variant="danger"
                  accessibleName={tS4('templates.deleteAccessible', { name: template.name })}
                  onPress={() => setRemoving(template)}
                >
                  {tS4('templates.delete')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <CommandMessage message={command.message} />
      {editing === null ? (
        <Button
          variant="primary"
          icon="plus"
          buttonRef={newButton}
          onPress={() => {
            command.setMessage(null);
            setEditing('new');
          }}
        >
          {tS4('templates.formNew')}
        </Button>
      ) : (
        <TemplateForm
          key={editing === 'new' ? 'new' : editing.id}
          template={editing === 'new' ? null : editing}
          templates={templates}
          accountId={accountId}
          onClose={() => setEditing(null)}
          onDirty={setDirty}
          onOutdated={reload}
          onSaved={() => {
            setEditing(null);
            command.setMessage({ tone: 'ok', text: tS4('templates.saved') });
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={switching !== null}
        title={t('dialog.discard.title')}
        confirmLabel={t('dialog.discard.confirm')}
        cancelLabel={t('dialog.discard.keep')}
        tone="danger"
        onConfirm={() => {
          command.setMessage(null);
          setEditing(switching);
          setSwitching(null);
        }}
        onCancel={() => setSwitching(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={tS4('templates.deleteTitle')}
        body={tS4('templates.deleteBody')}
        confirmLabel={tS4('templates.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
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

type FormProps = {
  template: FoodTemplate | null;
  templates: FoodTemplates;
  accountId: AccountId;
  onClose(): void;
  onSaved(): void;
  onDirty(dirty: boolean): void;
  onOutdated(): void;
};

function TemplateForm({
  template,
  templates,
  accountId,
  onClose,
  onSaved,
  onDirty,
  onOutdated,
}: FormProps): ReactElement {
  const [initial] = useState(() => draftOf(template));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const command = useTemplateCommand(accountId);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => focusFirstInvalid(form.current), [errors]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const changed = JSON.stringify(draft) !== JSON.stringify(initial);
  const discard = useDiscardGuard(changed);
  useEffect(() => onDirty(changed), [changed, onDirty]);
  const update = (next: Partial<Draft>): void => setDraft((d) => ({ ...d, ...next }));
  const error = (field: keyof Errors): { error?: string } => (errors[field] ? { error: errors[field] } : {});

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
      (operationId) => templates.saveTemplate(input, { operationId, accountId }),
      tS4('templates.saved'),
      onOutdated,
    );
    if (done) onSaved();
  };

  return (
    <section aria-labelledby="template-form" className="card">
      <h2 ref={heading} id="template-form" tabIndex={-1} className="card__title">
        {tS4(template ? 'templates.formEdit' : 'templates.formNew')}
      </h2>
      <form
        className="food"
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={t('food.personal.name')}
          value={draft.name}
          onChange={(name) => update({ name })}
          {...error('name')}
        />
        <ChoiceGroup
          appearance="chips"
          legend={t('food.personal.basis')}
          value={draft.basis}
          options={PERSONAL_FOOD_BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
          onChange={(basis) => update({ basis })}
          {...error('basis')}
        />
        <div className="b5-pair">
          <NumberField
            label={t('food.personal.energyValue')}
            value={draft.energyValue}
            onChange={(energyValue) => update({ energyValue })}
            {...error('energyValue')}
          />
          <ChoiceGroup
            legend={t('food.personal.energyUnit')}
            value={draft.energyUnit}
            options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
            onChange={(energyUnit) => update({ energyUnit })}
            {...error('energyUnit')}
          />
        </div>
        <NumberField
          label={t('food.personal.protein')}
          value={draft.proteinPerBasis}
          onChange={(proteinPerBasis) => update({ proteinPerBasis })}
          {...error('proteinPerBasis')}
        />
        <NumberField
          label={t('food.personal.fat')}
          value={draft.fatPerBasis}
          onChange={(fatPerBasis) => update({ fatPerBasis })}
          {...error('fatPerBasis')}
        />
        <NumberField
          label={t('food.personal.carbohydrate')}
          value={draft.carbohydratePerBasis}
          onChange={(carbohydratePerBasis) => update({ carbohydratePerBasis })}
          {...error('carbohydratePerBasis')}
        />
        <NumberField
          label={tS4('templates.portion')}
          value={draft.portion}
          onChange={(portion) => update({ portion })}
          {...error('portion')}
        />
        <CommandMessage message={command.message} />
        <Button variant="primary" type="submit" busy={command.busy}>
          {tS4('templates.save')}
        </Button>
        <Button variant="secondary" onPress={onClose}>
          {tS4('templates.cancel')}
        </Button>
      </form>
      {discard}
    </section>
  );
}
