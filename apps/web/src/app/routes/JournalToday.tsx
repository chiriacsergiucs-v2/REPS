// SCR-010 Journal today (RT-05; WP-045, F-017, F-018, F-019): composition only (UI-D02, ADR-011). The sections are the
// widgets of the client-home default layout (F-098, ADR-033, Task 757), rendered by CMP-213: food's day summary, then
// strength's start card; each loads and fails on its own (AC-F098-01, AC-F098-06). The stored layout and edit mode are
// CMP-213's host, ClientHome (Task 758). The connection
// banner is a slot that consent fills after an acceptance (CMP-169, WP-058, RV4-018); with F-020 off it stays empty.
// A launch at `/` with a draft opens SCR-021 before this screen (RootRedirect, UI-D23); so does a launch at `/jurnal`
// (navigation.md › Draft at launch), told from an in-app visit by the router's launch flag.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { LOCALE, t } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import { type CivilDate } from '@reps/shared/time';
import { HeroImage, IconListRow } from '../../ui-kit/index.ts';
import { ClientHome } from '../dashboard/ClientHome.tsx';
import { href, useRouter } from '../router.tsx';
import { PATHS } from '../routes.ts';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';
import { TrainerAccess } from './TrainerAccess.tsx';
import { VolumeTile } from './VolumeTile.tsx';
import { WeightTile } from './WeightTile.tsx';

/** "marți, 8 dec.": today's date under the title, not part of the h1 (RV3-022). */
function dayLine(date: CivilDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export function JournalToday({ banner = null }: { banner?: ReactNode }): ReactElement | null {
  const { now, data, account } = useServices();
  const { launch, navigate } = useRouter();
  const today = useToday(now, data.zone);
  // UI-D23: on a launch at `/jurnal`, a draft of this account opens SCR-021 without a tap; nothing shows meanwhile.
  const [checking, setChecking] = useState(() => launch && __FEATURE_F_018__ && account !== null);
  useEffect(() => {
    if (!__FEATURE_F_018__ || !checking || !account) return;
    let live = true;
    void data.strength.loadDraft(account.id).then((draft) => {
      if (!live) return;
      if (draft.ok && draft.value) navigate('/antrenamente/activ', { replace: true });
      else setChecking(false);
    });
    return () => {
      live = false;
    };
  }, [checking, account, data, navigate]);
  useEffect(() => {
    document.title = `${t('journal.title')} · ${t('shell.wordmark')}`;
  }, []);
  if (checking) return null;
  return (
    <div className="screen">
      <HeroImage
        art={document.documentElement.dataset.theme === 'femeie' ? 'original-f-today' : 'original-b-today'}
        variant="banner"
      />
      <div className="journal__head">
        <h1 tabIndex={-1} className="screen__title">
          {t('journal.title')}
        </h1>
        <p>{dayLine(today)}</p>
      </div>
      <ClientHome banner={banner} />
      {__FEATURE_F_018__ ? <VolumeTile /> : null}
      {__FEATURE_F_141__ ? <WeightTile /> : null}
      {__FEATURE_F_020__ && __FEATURE_F_021__ ? <TrainerAccess /> : null}
      {__FEATURE_F_109__ || (__FEATURE_F_017__ && __FEATURE_F_018__) ? (
        <div className="card">
          <ul className="list">
            {__FEATURE_F_109__ ? (
              <li>
                <IconListRow icon="check" to={href(PATHS.today)} label={tS1('plan.today.title')} />
              </li>
            ) : null}
            {/* SCR-063 and SCR-065 compose food and strength, so both features are needed. */}
            {__FEATURE_F_017__ && __FEATURE_F_018__ ? (
              <>
                <li>
                  <IconListRow icon="calendar" to={href(PATHS.weekly)} label={t('weekly.title')} />
                </li>
                <li>
                  <IconListRow icon="history" to={href(PATHS.history)} label={t('charts.title')} />
                </li>
              </>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
