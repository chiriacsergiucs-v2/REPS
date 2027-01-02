// SCR-126 with starter routine links (Task 1042, F-066): the trainer makes a link to a plan, copies it and removes it.
// The link shows the latest version without the note and the loads; the database decides both halves (ADR-009).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { ok } from '@reps/shared/result';
import type { CoachingPlan, StarterLinks } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import { tStarterRoutine } from '@reps/i18n/starter-routine';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  CommandMessage,
  ConfirmDialog,
  ReadError,
  readFailureText,
  TextField,
  useFocusWhenLost,
  useLoad,
} from '../../../ui-kit/index.ts';
import { usePlanCommand } from './plan-run.ts';
import { PlansScreen, type PlansScreenProps } from './PlansScreen.tsx';

type LinkProps = { links: StarterLinks; linkOf(token: string): string };

export function PlansWithStarterLinks({
  links,
  linkOf,
  ...plans
}: Omit<PlansScreenProps, 'share'> & LinkProps): ReactElement {
  const { accountId } = plans;
  const read = useCallback(() => links.listStarterLinks({ trainerId: accountId }), [links, accountId]);
  const [loaded, reload] = useLoad(read);
  return (
    <PlansScreen
      {...plans}
      share={{
        notice:
          loaded.status === 'error' ? (
            <ReadError text={readFailureText(loaded.error)} onRetry={reload} />
          ) : (
            <p className="coaching__hint">{tStarterRoutine('starter.link.shows')}</p>
          ),
        of: (plan) =>
          loaded.status === 'ready' ? (
            <PlanLink
              plan={plan}
              token={loaded.value.find((link) => link.planId === plan.id)?.token}
              links={links}
              linkOf={linkOf}
              accountId={accountId}
              onChanged={reload}
            />
          ) : null,
      }}
    />
  );
}

type PlanLinkProps = LinkProps & {
  plan: CoachingPlan;
  token: string | undefined;
  accountId: AccountId;
  onChanged(): void;
};

function PlanLink({ plan, token, links, linkOf, accountId, onChanged }: PlanLinkProps): ReactElement {
  const command = usePlanCommand(accountId);
  const [copied, setCopied] = useState<'none' | 'copied' | 'failed'>('none');
  const [removing, setRemoving] = useState(false);
  // Making or removing the link takes the pressed button with it.
  const createButton = useRef<HTMLButtonElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  useFocusWhenLost(token ?? '', () => copyButton.current ?? createButton.current);
  const named = { plan: plan.name };

  const create = async (): Promise<void> => {
    setCopied('none');
    const done = await command.run(
      'coaching_create_starter_link',
      plan.id,
      { planId: plan.id },
      (operationId) => links.createStarterLink({ planId: plan.id }, { operationId, accountId }),
      tStarterRoutine('starter.link.ready'),
      onChanged,
    );
    if (done) onChanged();
  };

  const remove = async (): Promise<void> => {
    setRemoving(false);
    setCopied('none');
    let already = false;
    const done = await command.run(
      'coaching_delete_starter_link',
      plan.id,
      { planId: plan.id },
      async (operationId) => {
        const result = await links.deleteStarterLink({ planId: plan.id }, { operationId, accountId });
        already = !result.ok && result.error.kind === 'not_found';
        return already ? ok({ planId: plan.id }) : result;
      },
      tStarterRoutine('starter.link.removed'),
    );
    if (!done) return;
    if (already) command.setMessage({ tone: 'ok', text: tStarterRoutine('starter.link.alreadyRemoved') });
    onChanged();
  };

  const copy = async (value: string): Promise<void> => {
    setCopied('none');
    command.setMessage(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <div className="coaching__composer">
      {token === undefined ? (
        <Button
          variant="secondary"
          buttonRef={createButton}
          busy={command.busy}
          accessibleName={tStarterRoutine('starter.link.createNamed', named)}
          onPress={() => void create()}
        >
          {tStarterRoutine('starter.link.create')}
        </Button>
      ) : (
        <>
          <TextField
            label={tStarterRoutine('starter.link.label', named)}
            value={linkOf(token)}
            onChange={() => undefined}
            readOnly
            multiline
          />
          <div className="coaching__actions">
            <Button
              variant="secondary"
              buttonRef={copyButton}
              accessibleName={tStarterRoutine('starter.link.copyNamed', named)}
              onPress={() => void copy(linkOf(token))}
            >
              {tStarterRoutine('starter.link.copy')}
            </Button>
            <Button
              variant="danger"
              busy={command.busy}
              accessibleName={tStarterRoutine('starter.link.removeNamed', named)}
              onPress={() => setRemoving(true)}
            >
              {tStarterRoutine('starter.link.remove')}
            </Button>
          </div>
        </>
      )}
      {copied === 'failed' ? (
        <p className="field__error" role="alert">
          {tStarterRoutine('starter.link.copyFailed')}
        </p>
      ) : null}
      <p role="status">{copied === 'copied' ? tStarterRoutine('starter.link.copied') : ''}</p>
      <CommandMessage message={command.message} />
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
    </div>
  );
}
