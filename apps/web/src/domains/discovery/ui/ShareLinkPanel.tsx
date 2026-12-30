// SCR-128, the sharing half (Task 1025, F-026): inside the share screen, an explicit press creates a link for the fields
// chosen there; nothing is created by default. The link holds a random token only. The screen mounts this afresh when the
// chosen fields change, so a link never stands beside a choice it was not made with.
import { useRef, useState, type ReactElement } from 'react';
import { tS5 } from '@reps/i18n/screens-s5';
import { newOperationId } from '@reps/backend';
import type { ShareLinkData } from '@reps/domain-discovery';
import { Button, TextField } from '../../../ui-kit/index.ts';
import './discovery.css';

export interface ShareLinkPanelProps {
  data: ShareLinkData;
  excluded: ReadonlyArray<string>;
  /** The absolute address of the landing page of a token. */
  linkOf: (token: string) => string;
}

export function ShareLinkPanel({ data, excluded, linkOf }: ShareLinkPanelProps): ReactElement {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copy, setCopy] = useState<'none' | 'copied' | 'failed'>('none');
  // One id per intended link: a retry after a lost answer makes no second link.
  const operation = useRef(newOperationId());
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const create = async (): Promise<void> => {
    setBusy(true);
    setFailed(false);
    const made = await data.createShareLink({ excludedFields: excluded }, { operationId: operation.current });
    setBusy(false);
    if (made.ok) setLink(linkOf(made.value.token));
    else setFailed(true);
  };
  const onCopy = async (value: string): Promise<void> => {
    setCopy('none');
    try {
      await navigator.clipboard.writeText(value);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  };

  return (
    <section className="discovery__section">
      <h2>{tS5('share.link.heading')}</h2>
      <p className="field__hint">{tS5('share.link.hint')}</p>
      {link ? (
        <>
          <TextField
            label={tS5('share.link.label')}
            value={link}
            onChange={() => undefined}
            readOnly
            multiline
          />
          <div className="discovery__actions">
            <Button variant="secondary" onPress={() => void onCopy(link)}>
              {tS5('share.link.copy')}
            </Button>
            {canShare ? (
              <Button variant="secondary" onPress={() => void navigator.share({ url: link }).catch(() => undefined)}>
                {tS5('share.link.send')}
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <Button variant="secondary" disabled={busy} onPress={() => void create()}>
          {tS5('share.link.create')}
        </Button>
      )}
      {failed ? (
        <p className="field__error" role="alert">
          {tS5('share.link.failed')}
        </p>
      ) : null}
      {copy === 'failed' ? (
        <p className="field__error" role="alert">
          {tS5('share.link.copyFailed')}
        </p>
      ) : null}
      <p role="status">{copy === 'copied' ? tS5('share.link.copied') : ''}</p>
    </section>
  );
}
