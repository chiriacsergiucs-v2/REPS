// SCR-132 Food from the trainer (client; Task 1033, F-044, ADR-060): the templates sent to the signed-in client, a
// preview of every value (a macro that was not entered says so, never 0, BR-008) and a save that makes an ordinary
// personal food of the client's own. A template can be wrong (B:206), so the client confirms the copy.
import { useCallback, useState, type ReactElement } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { FoodTemplate, FoodTemplates } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';
import {
  Button,
  CommandMessage,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useLoad,
  HeroImage,
} from '../../../ui-kit/index.ts';
import { useTemplateCommand } from './template-run.ts';
import { BASIS_KEY, energyText } from './shared.ts';
import './food.css';

export interface ReceivedTemplatesScreenProps {
  templates: FoodTemplates;
  accountId: AccountId;
  zone: IanaZone;
  /** The client's own foods (SCR-072), where a saved copy appears. */
  foodsHref: string;
}

export function ReceivedTemplatesScreen(props: ReceivedTemplatesScreenProps): ReactElement {
  const { templates, accountId, zone, foodsHref } = props;
  const read = useCallback(() => templates.listReceivedTemplates({ clientId: accountId }), [templates, accountId]);
  const [loaded, reload] = useLoad(read);
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const command = useTemplateCommand(accountId);

  const save = async (template: FoodTemplate): Promise<void> => {
    const input = { templateId: template.id, entryZone: zone };
    setSaved(null);
    const done = await command.run(
      'food_copy_trainer_template',
      template.id,
      input,
      (operationId) => templates.copyTemplate(input, { operationId, accountId }),
      tS4('received.saved'),
    );
    if (done) setSaved(template.id);
  };

  const amount = (value: Decimal | undefined): string => (value ? formatDecimal(value) : tS4('received.missing'));

  return (
    <div className="screen food">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="alimente-de-la-antrenor" variant="banner" />
        <ScreenTitle>{tS4('received.title')}</ScreenTitle>
      </div>
      {loaded.status === 'loading' ? <LoadingState rows={3} /> : null}
      {loaded.status === 'error' ? <ReadError text={readFailureText(loaded.error)} onRetry={reload} /> : null}
      {loaded.status === 'ready' && loaded.value.length === 0 ? (
        <EmptyState
          text={tS4('received.empty')}
          action={
            <a className="link" href={foodsHref}>
              {tS4('received.toFoods')}
            </a>
          }
        />
      ) : null}
      {loaded.status === 'ready' && loaded.value.length > 0 ? (
        <ul className="food__list">
          {loaded.value.map((template) => (
            <li key={template.id} className="card food__entry">
              <span className="food__entry-text">{template.name}</span>
              <span className="food__meta">
                {t('food.personal.rowMeta', {
                  energy: energyText(template.energyValue, template.energyUnit),
                  basis: t(BASIS_KEY[template.basis]),
                })}
              </span>
              <Button
                variant="secondary"
                accessibleName={tS4('received.previewAccessible', { name: template.name })}
                onPress={() => {
                  command.setMessage(null);
                  setOpen(open === template.id ? null : template.id);
                }}
              >
                {tS4('received.preview')}
              </Button>
              {open === template.id ? (
                <>
                  <dl>
                    <dt>{tS4('received.energy')}</dt>
                    <dd>{energyText(template.energyValue, template.energyUnit)}</dd>
                    <dt>{tS4('received.protein')}</dt>
                    <dd>{amount(template.proteinPerBasis)}</dd>
                    <dt>{tS4('received.fat')}</dt>
                    <dd>{amount(template.fatPerBasis)}</dd>
                    <dt>{tS4('received.carbohydrate')}</dt>
                    <dd>{amount(template.carbohydratePerBasis)}</dd>
                    <dt>{tS4('received.portion')}</dt>
                    <dd>{amount(template.defaultPortion)}</dd>
                  </dl>
                  <p>{tS4('received.check')}</p>
                  <CommandMessage message={command.message} />
                  <Button variant="primary" busy={command.busy} onPress={() => void save(template)}>
                    {tS4('received.save')}
                  </Button>
                  {saved === template.id ? (
                    <a className="link" href={foodsHref}>
                      {tS4('received.toFoods')}
                    </a>
                  ) : null}
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
