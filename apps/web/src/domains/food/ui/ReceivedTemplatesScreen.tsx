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
  Icon,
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
  const command = useTemplateCommand(accountId);

  const save = async (template: FoodTemplate): Promise<void> => {
    const input = { templateId: template.id, entryZone: zone };
    await command.run(
      'food_copy_trainer_template',
      template.id,
      input,
      (operationId) => templates.copyTemplate(input, { operationId, accountId }),
      tS4('received.saved'),
    );
  };

  const amount = (value: Decimal | undefined): string => (value ? formatDecimal(value) : tS4('received.missing'));

  return (
    <div className="screen food">
      <div className="card screen-header screen-header--stacked b4-received-head">
        <HeroImage art="alimente-de-la-antrenor" variant="banner" />
        <span className="badge b4-chip">
          <Icon name="people" />
          {tS4('received.shared')}
        </span>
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
        <>
          <ul className="b4-meals">
            {loaded.value.map((template) => (
              <li key={template.id} className="card b4-template">
                <div className="b4-template__head">
                  <div className="b4-template__text">
                    <h2 className="card__title">{template.name}</h2>
                    <span className="food__meta">
                      {t('food.personal.rowMeta', {
                        energy: energyText(template.energyValue, template.energyUnit),
                        basis: t(BASIS_KEY[template.basis]),
                      })}
                    </span>
                  </div>
                  <Button
                    variant="secondary"
                    pressed={open === template.id}
                    accessibleName={tS4('received.previewAccessible', { name: template.name })}
                    onPress={() => {
                      command.setMessage(null);
                      setOpen(open === template.id ? null : template.id);
                    }}
                  >
                    {tS4('received.preview')}
                  </Button>
                </div>
                {open === template.id ? (
                  <>
                    <dl className="b4-values">
                      {[
                        [tS4('received.energy'), energyText(template.energyValue, template.energyUnit)],
                        [tS4('received.protein'), amount(template.proteinPerBasis)],
                        [tS4('received.fat'), amount(template.fatPerBasis)],
                        [tS4('received.carbohydrate'), amount(template.carbohydratePerBasis)],
                        [tS4('received.portion'), amount(template.defaultPortion)],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd className={value === tS4('received.missing') ? 'b4-values__missing' : undefined}>
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="b4-note">
                      <Icon name="info" />
                      {tS4('received.check')}
                    </p>
                    <CommandMessage message={command.message} />
                    <Button variant="primary" icon="bookmark" busy={command.busy} onPress={() => void save(template)}>
                      {tS4('received.save')}
                    </Button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <a className="link b4-more" href={foodsHref}>
            {tS4('received.toFoods')}
            <Icon name="chevron-right" />
          </a>
        </>
      ) : null}
    </div>
  );
}
