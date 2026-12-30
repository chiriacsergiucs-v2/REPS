// The web flows with their status (docs/ui-inventory/web-flows.md), what has no code and what was not reviewed.
import type { ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { Panel } from '../components/ui.tsx';

export function Flows(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const { flows, missing, notReviewed } = data.planning.web;
  return (
    <div className="story">
      <h1>{t('flowsTitle')}</h1>
      <p className="lead">{t('flowsLead', { n: flows.length })}</p>
      {flows.map((f) => (
        <Panel key={f.name} title={f.name}>
          <p>{f.status}</p>
          <p className="muted">{f.features}</p>
          <p className="small">{f.routes}</p>
          <p className="small">{f.tests}</p>
        </Panel>
      ))}
      <Panel title={t('flowsMissing')}>
        <p>{missing}</p>
      </Panel>
      <Panel title={t('flowsNotReviewed')}>
        <p>{notReviewed}</p>
      </Panel>
    </div>
  );
}
