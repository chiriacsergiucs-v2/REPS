// SCR-010 Journal today (RT-05; WP-045, F-017, F-018, F-019): composition only (UI-D02, ADR-011). The sections are the
// widgets of the client-home default layout (F-098, ADR-033, Task 757), rendered by CMP-213: food's day summary, then
// strength's start card; each loads and fails on its own (AC-F098-01, AC-F098-06). The stored layout and edit mode
// come with Task 758. The connection
// banner is a slot that consent fills after an acceptance (CMP-169, WP-058, RV4-018); with F-020 off it stays empty.
// A launch at `/` with a draft opens SCR-021 before this screen (RootRedirect, UI-D23); so does a launch at `/jurnal`
// (navigation.md › Draft at launch), told from an in-app visit by the router's launch flag.
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { LOCALE, t } from '@reps/i18n';
import { defaultLayout } from '@reps/shared/dashboard';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import { deviceZone } from '../context-strength.ts';
import { CLIENT_HOME_REGISTRY, CLIENT_HOME_VIEWS } from '../dashboard/client-home.tsx';
import { DashboardGrid } from '../dashboard/DashboardGrid.tsx';
import { useRouter } from '../router.tsx';
import { useServices } from '../services.tsx';

/** "marți, 8 dec.": today's date under the title, not part of the h1 (RV3-022). */
function dayLine(date: CivilDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

const DEFAULT_LAYOUT = defaultLayout('client_home', CLIENT_HOME_REGISTRY);

export function JournalToday({ banner = null }: { banner?: ReactNode }): ReactElement | null {
  const { now, data, account } = useServices();
  const { launch, navigate } = useRouter();
  const today = useMemo(() => civilDateAt(now(), data.zone ?? deviceZone()), [now, data]);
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
    <div className="screen journal">
      <h1 tabIndex={-1} className="screen__title">
        {t('journal.title')}
      </h1>
      <p>{dayLine(today)}</p>
      {banner}
      <DashboardGrid layout={DEFAULT_LAYOUT} views={CLIENT_HOME_VIEWS} />
    </div>
  );
}
