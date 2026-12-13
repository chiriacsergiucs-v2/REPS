import type { ReactElement } from 'react';
import { SourceAudit } from '../components/SourceAudit.tsx';
import { useApp, useT } from '../ctx.tsx';

export function Workspace(): ReactElement {
  const { data, lang } = useApp();
  const t = useT();
  return (
    <>
      <h1>{t('navWorkspace')}</h1>
      <SourceAudit key={data.plan.meta.head} head={data.plan.meta.head} lang={lang} />
    </>
  );
}
