// Trainer goal form of SCR-045 (F-093; screens.md › SCR-045; D-485): a goal the trainer sets for a client whose
// nutrition is shared. It is a separate record; the client's own goal is never changed. The database decides: without an
// active nutrition grant the command is denied (ADR-009, AC-F093-07). Passed to the screen as a slot when F-093 is on.
import type { ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { pendingKey, runWithPending } from '../../../platform/commands/index.ts';
import type { AccountId } from '../../../shared/ids.ts';
import type { CivilDate } from '../../../shared/time.ts';
import type { FoodTrainerReads } from '../data/trainer.ts';
import type { GoalInput } from '../model/index.ts';
import { GoalForm } from './GoalForm.tsx';

export interface TrainerGoalFormProps {
  data: FoodTrainerReads;
  accountId: AccountId;
  clientId: AccountId;
  today: CivilDate;
  online: boolean;
}

export function TrainerGoalForm(props: TrainerGoalFormProps): ReactElement {
  const { data, accountId, clientId, today, online } = props;
  const save = async (input: GoalInput) => {
    const saved = await runWithPending(
      pendingKey(accountId, 'food_set_trainer_goal', clientId, input.effectiveFrom, input.energy.value),
      { clientId, input },
      (operationId) => data.saveTrainerGoal({ clientId, input }, { operationId, accountId }),
    );
    return saved.ok ? null : saved.error;
  };
  return (
    <section className="card food__section" aria-labelledby="tfood-goal-title">
      <h2 id="tfood-goal-title" className="food__section-title">
        {t('tfood.goal.title')}
      </h2>
      <GoalForm
        defaultFrom={today}
        submitLabel={t('tfood.goal.save')}
        savedText={t('tfood.goal.saved')}
        online={online}
        onSave={save}
        consentKey="tfood.goal.clientConsent"
      />
    </section>
  );
}
