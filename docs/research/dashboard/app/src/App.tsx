// The shell: header with navigation, search and the language and theme toggles; the data loader; the hash router.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { AppContext, readStored, useApp, useLocale, useT, writeStored, type Theme } from './ctx.tsx';
import { copy, type Lang } from './copy.ts';
import { index, loadPlan, type Data } from './data.ts';
import { useRoute } from './router.ts';
import { Search } from './components/Search.tsx';
import { Empty, formatDate } from './components/ui.tsx';
import { Competitors, CatalogueDetail, RawDetail } from './views/Competitors.tsx';
import { Decisions, DecisionDetail, AdrDetail, QuestionDetail, RiskDetail } from './views/Decisions.tsx';
import { Home } from './views/Home.tsx';
import { Proposals, EntryDetail, TaskDetail } from './views/Proposals.tsx';
import { ChapterView, LineView } from './views/Research.tsx';
import { Roadmap, MilestoneDetail, EarlyDecisionDetail } from './views/Roadmap.tsx';
import { PlanningProvider } from './planning.tsx';
import { DeliveryItem } from './views/DeliveryItem.tsx';
import { Progress } from './views/Progress.tsx';
import { Workspace } from './views/Workspace.tsx';
import { Start } from './views/Start.tsx';
import { Trust } from './views/Trust.tsx';

const NAV = [
  ['/', 'navHome'],
  ['/start', 'navStart'],
  ['/competitori', 'navCompetitors'],
  ['/propuneri', 'navProposals'],
  ['/drum', 'navRoadmap'],
  ['/decizii', 'navDecisions'],
  ['/incredere', 'navTrust'],
  ['/workspace', 'navWorkspace'],
] as const;

function sectionOf(path: string): string {
  if (path === '/') return path;
  if (path === '/start') return path;
  if (path === '/workspace' || path === '/workspace/progress' || path.startsWith('/workspace/delivery/'))
    return '/workspace';
  if (/^\/(competitori|CAT-|RAW-|linie|capitol)/.test(path)) return '/competitori';
  if (/^\/(propuneri|PF-|PT-)/.test(path)) return '/propuneri';
  if (/^\/(drum|PM-|ED-)/.test(path)) return '/drum';
  if (/^\/(decizii|PA-|PO-|PRK-)/.test(path)) return '/decizii';
  if (path.startsWith('/incredere')) return '/incredere';
  return '';
}

function Outlet(): ReactElement {
  const route = useRoute();
  const t = useT();
  const { path, params } = route;
  useEffect(() => {
    window.scrollTo(0, 0);
    const h = document.querySelector<HTMLElement>('main h1');
    h?.setAttribute('tabindex', '-1');
    h?.focus({ preventScroll: true });
  }, [path]);
  let view: ReactElement;
  const id = path.slice(1);
  if (path === '/') view = <Home />;
  else if (path === '/start') view = <Start />;
  else if (path === '/competitori') view = <Competitors params={params} />;
  else if (path === '/propuneri') view = <Proposals params={params} />;
  else if (path === '/drum') view = <Roadmap params={params} />;
  else if (path === '/decizii') view = <Decisions params={params} />;
  else if (path.startsWith('/decizii/')) view = <DecisionDetail order={path.slice(9)} />;
  else if (path === '/incredere') view = <Trust />;
  else if (path === '/workspace') view = <Workspace />;
  else if (path === '/workspace/progress') view = <Progress />;
  else if (path.startsWith('/workspace/delivery/'))
    view = <DeliveryItem id={path.slice('/workspace/delivery/'.length)} />;
  else if (path.startsWith('/linie/')) view = <LineView line={Number(path.slice(7))} />;
  else if (path.startsWith('/capitol/')) view = <ChapterView n={Number(path.slice(9))} />;
  else if (/^CAT-\d+$/.test(id)) view = <CatalogueDetail id={id} />;
  else if (/^RAW-[A-Z]+-\d+$/.test(id)) view = <RawDetail id={id} />;
  else if (/^PF-\d+$/.test(id)) view = <EntryDetail id={id} />;
  else if (/^PT-\d+$/.test(id)) view = <TaskDetail id={id} />;
  else if (/^PM-\d+$/.test(id)) view = <MilestoneDetail id={id} />;
  else if (/^ED-\d+$/.test(id)) view = <EarlyDecisionDetail id={id} />;
  else if (/^PA-\d+$/.test(id)) view = <AdrDetail id={id} />;
  else if (/^PO-\d+$/.test(id)) view = <QuestionDetail id={id} />;
  else if (/^PRK-\d+$/.test(id)) view = <RiskDetail id={id} />;
  else
    view = (
      <Empty>
        {t('notFound')} <a href="#/">{t('backHome')}</a>
      </Empty>
    );
  return (
    <main id="main" key={path} className="view-enter">
      {view}
    </main>
  );
}

function Shell(): ReactElement {
  const { lang, setLang, theme, setTheme, data } = useApp();
  const t = useT();
  const { path } = useRoute();
  const current = sectionOf(path);
  const locale = useLocale();
  return (
    <div>
      <a className="skip" href="#main">
        {t('skip')}
      </a>
      <header className="top">
        <a className="brand" href="#/" translate="no">
          {t('brand')}
        </a>
        <nav className="nav" aria-label={t('navLabel')}>
          {NAV.map(([to, key]) => (
            <a key={to} href={`#${to}`} aria-current={current === to ? 'page' : undefined}>
              {t(key)}
            </a>
          ))}
        </nav>
        <div className="tools">
          <Search />
          <button
            type="button"
            className="pill"
            aria-pressed={lang === 'en'}
            onClick={() => setLang(lang === 'ro' ? 'en' : 'ro')}
            aria-label={lang === 'ro' ? t('toEnglish') : t('toRomanian')}
            translate="no"
          >
            {lang === 'ro' ? 'RO · en' : 'ro · EN'}
          </button>
          <button
            type="button"
            className="pill"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`${t('theme')}: ${theme === 'dark' ? t('themeLight') : t('themeDark')}`}
          >
            {theme === 'dark' ? '☾' : '☀'}
          </button>
          <span className="pill warn" title={t('proposalsOnlyTitle')} translate="no">
            {t('proposalsOnly')}
          </span>
          <span className="muted generated" style={{ fontFamily: 'var(--mono)', fontSize: 11 }} translate="no">
            {t('generated', { date: formatDate(locale, data.plan.meta.generatedAt), head: data.plan.meta.head })}
          </span>
        </div>
      </header>
      <Outlet />
    </div>
  );
}

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function App(): ReactElement {
  const [lang, setLangState] = useState<Lang>(() => (readStored('ritm-plan-lang') === 'en' ? 'en' : 'ro'));
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = readStored('ritm-plan-theme');
    return stored === 'light' || stored === 'dark' ? stored : systemTheme();
  });
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      m.content = theme === 'dark' ? '#070b14' : '#f4f6fa';
    });
  }, [theme, lang]);
  useEffect(() => {
    // Follow the system until the viewer picks a theme.
    if (readStored('ritm-plan-theme')) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => setThemeState(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    let live = true;
    loadPlan()
      .then((plan) => {
        if (live) setData(index(plan));
      })
      .catch((e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      live = false;
    };
  }, []);
  const value = useMemo(
    () =>
      data && {
        lang,
        setLang: (l: Lang) => {
          setLangState(l);
          writeStored('ritm-plan-lang', l);
        },
        theme,
        setTheme: (th: Theme) => {
          setThemeState(th);
          writeStored('ritm-plan-theme', th);
        },
        data,
      },
    [lang, theme, data],
  );
  if (error)
    return (
      <Empty>
        {copy(lang, 'loadError')} <code>{error}</code>
      </Empty>
    );
  if (!value) return <Empty aria-live="polite">{copy(lang, 'loading')}</Empty>;
  return (
    <AppContext.Provider value={value}>
      <PlanningProvider head={value.data.plan.meta.head}>
        <Shell />
      </PlanningProvider>
    </AppContext.Provider>
  );
}
