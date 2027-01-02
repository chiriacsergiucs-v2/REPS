// SCR-128, the visitor half (Task 1025, F-026): the page a share link opens. Opening it reads and writes nothing, so an
// automated preview counts nobody; a signed-in visitor is counted only by pressing "continue" (Question 870). It shows
// no journal value: the link carries none.
import { useRef, useState, type ReactElement } from 'react';
import { tS5 } from '@reps/i18n/screens-s5';
import { newOperationId } from '@reps/backend';
import { isShareToken, type ShareLinkData } from '@reps/domain-discovery';
import { Button, Card, EmptyState, HeroImage, ScreenTitle } from '../../../ui-kit/index.ts';
import './discovery.css';

export interface ShareLandingScreenProps {
  data: ShareLinkData;
  token: string;
  signedIn: boolean;
  signInHref: string;
  onContinued: () => void;
}

export function ShareLandingScreen(props: ShareLandingScreenProps): ReactElement {
  const { data, token, signedIn, signInHref, onContinued } = props;
  const [missing, setMissing] = useState(!isShareToken(token));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const operation = useRef(newOperationId());

  const proceed = async (): Promise<void> => {
    setBusy(true);
    setFailed(false);
    const done = await data.continueFromShare({ token }, { operationId: operation.current });
    setBusy(false);
    if (done.ok) onContinued();
    else if (done.error.kind === 'not_found') setMissing(true);
    else setFailed(true);
  };

  return (
    <div className="screen discovery share-landing">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="link-primit" variant="thumb" />
        <div className="screen-header__text">
          <ScreenTitle>{tS5('share.landing.title')}</ScreenTitle>
        </div>
      </div>
      <Card>
        {missing ? (
          <EmptyState text={tS5('share.landing.notFound')} />
        ) : (
          <>
            <p>{tS5('share.landing.text')}</p>
            {signedIn ? (
              <Button variant="primary" busy={busy} onPress={() => void proceed()}>
                {tS5('share.landing.continue')}
              </Button>
            ) : (
              <a className="btn btn--primary" href={signInHref}>
                <span className="btn__label">{tS5('share.landing.signIn')}</span>
              </a>
            )}
            {failed ? (
              <p className="field__error" role="alert">
                {tS5('share.landing.failed')}
              </p>
            ) : null}
          </>
        )}
      </Card>
    </div>
  );
}
