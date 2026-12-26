// The three-step first-run walkthrough (Task 480, PF-087). Finishing, skipping and closing all record it as seen
// (C-ID onboarding flag, Task 479). No trial text and no permission prompt.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { BottomSheet, Button } from '../ui-kit/index.ts';
import { useServices } from './services.tsx';

const STEPS = [
  { title: 'onboarding.food.title', text: 'onboarding.food.text' },
  { title: 'onboarding.strength.title', text: 'onboarding.strength.text' },
  { title: 'onboarding.share.title', text: 'onboarding.share.text' },
] as const;

export function OnboardingSheet({ onDone }: { onDone(): void }): ReactElement | null {
  const { account, data } = useServices();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  // "Previous" leaves with the first step, so each step change puts focus on the primary button.
  const primary = useRef<HTMLButtonElement>(null);
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    primary.current?.focus();
  }, [index]);
  if (!account || !step) return null;
  const last = index === STEPS.length - 1;

  // The sheet closes at once; a command without an answer stays pending and is resent at the next launch (D-427).
  const done = (): void => {
    void runWithPending(pendingKey(account.id, 'identity_mark_onboarding_seen'), {}, (operationId) =>
      data.identity.markOnboardingSeen({ operationId, accountId: account.id }),
    );
    onDone();
  };

  return (
    <BottomSheet
      open
      title={t('onboarding.title')}
      onClose={done}
      footer={
        <>
          <Button variant="primary" buttonRef={primary} onPress={last ? done : () => setIndex(index + 1)}>
            {t(last ? 'onboarding.done' : 'onboarding.next')}
          </Button>
          {index > 0 ? (
            <Button variant="secondary" onPress={() => setIndex(index - 1)}>
              {t('onboarding.previous')}
            </Button>
          ) : null}
          {last ? null : (
            <Button variant="text" onPress={done}>
              {t('onboarding.skip')}
            </Button>
          )}
        </>
      }
    >
      <div aria-live="polite">
        <p>{t('onboarding.progress', { step: String(index + 1), total: String(STEPS.length) })}</p>
        <h3>{t(step.title)}</h3>
        <p>{t(step.text)}</p>
      </div>
    </BottomSheet>
  );
}
