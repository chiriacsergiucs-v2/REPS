// SCR-059 About (screens.md; ADR-027, WP-083): the app, this build and the data controller's name, CUI and Reg. Com.
// number from release configuration, with a link to the privacy notice (SCR-058).
import { ScreenTitle } from '../../ui-kit/index.ts';
import type { ReactElement } from 'react';
import type { ControllerResult } from '../../platform/controller.ts';
import { t } from '@reps/i18n';
import { BackButton } from '../BackButton.tsx';
import { href } from '../router.tsx';
import { ControllerDetails } from './ControllerDetails.tsx';

export interface AboutProps {
  controller: ControllerResult;
  /** This build's number (VITE_CLIENT_BUILD, D-450) and commit (VITE_BUILD_SHA). */
  clientBuild: number;
  buildSha: string;
  /** Where "Înapoi" leads. */
  parent: string;
  privacyPath: string;
}

export function About({ controller, clientBuild, buildSha, parent, privacyPath }: AboutProps): ReactElement {
  return (
    <div className="screen legal">
      <BackButton parent={parent} />
      <ScreenTitle>{t('legal.about.title')}</ScreenTitle>
      <dl className="legal__facts card">
        <div className="legal__fact">
          <dt>{t('legal.about.app')}</dt>
          <dd>{t('legal.about.appName')}</dd>
        </div>
        <div className="legal__fact">
          <dt>{t('legal.about.build')}</dt>
          <dd>{t('legal.about.buildValue', { build: String(clientBuild), sha: buildSha.slice(0, 12) })}</dd>
        </div>
      </dl>
      <section className="legal__section card">
        <h2>{t('legal.about.controller')}</h2>
        <ControllerDetails controller={controller} />
      </section>
      <section className="legal__section card">
        <h2>{t('legal.about.sources')}</h2>
        <p>{t('legal.about.sourcesFood')}</p>
        <p>{t('legal.about.sourcesExercises')}</p>
      </section>
      <p className="legal__link">
        <a className="link" href={href(privacyPath)}>
          {t('legal.privacyLink')}
        </a>
      </p>
    </div>
  );
}
