// The shell: header with navigation, search and the language and theme toggles; the data loader; the hash router.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { AppContext, readStored, useApp, useLocale, useT, writeStored, type Theme } from './ctx.tsx';
import { copy, type Lang } from './copy.ts';
import { index, loadPlan, loadPlanning, refPath, type Data } from './data.ts';
import { EditsProvider, useEdits } from './edits.tsx';
import { useRoute } from './router.ts';
import { Search } from './components/Search.tsx';
import { Empty, formatDate } from './components/ui.tsx';
import { Competitors, CatalogueDetail, RawDetail } from './views/Competitors.tsx';
import { EpicView } from './views/Epic.tsx';
import { Flows } from './views/Flows.tsx';
import { Export } from './views/Export.tsx';
import { Legal, LegalDetail } from './views/Legal.tsx';
import { MapView } from './views/Map.tsx';
import { MilestoneDetail, Milestones } from './views/Milestones.tsx';
import { QuestionDetail, Questions } from './views/Questions.tsx';
import { ChapterView, LineView } from './views/Research.tsx';
import { TaskView } from './views/Task.tsx';

const NAV = [
  ['/', 'navHome'],
  ['/harta', 'navMap'],
  ['/fluxuri', 'navFlows'],
  ['/intrebari', 'navQuestions'],
  ['/legal', 'navLegal'],
  ['/competitori', 'navCompetitors'],
] as const;

function sectionOf(path: string): string {
  if (path === '/' || /^\/(etapa|epic|sarcina)\//.test(path)) return '/';
  if (path === '/harta') return '/harta';
  if (path === '/fluxuri') return '/fluxuri';
  if (path === '/intrebari' || path.startsWith('/intrebare/')) return '/intrebari';
  if (path === '/legal' || path.startsWith('/legal/')) return '/legal';
  if (/^\/(competitori|CAT-|RAW-|linie|capitol)/.test(path)) return '/competitori';
  if (path === '/export') return '/export';
  return '';
}

const num = (s: string): number => (/^\d+$/.test(s) ? Number(s) : NaN);

function Outlet(): ReactElement {
  const route = useRoute();
  const t = useT();
  const { data } = useApp();
  const { path, params } = route;
  useEffect(() => {
    window.scrollTo(0, 0);
    const h = document.querySelector<HTMLElement>('main h1');
    h?.setAttribute('tabindex', '-1');
    h?.focus({ preventScroll: true });
  }, [path]);
  let view: ReactElement;
  const id = path.slice(1);
  // An old id (WP-044, PF-001, OD-1 …) opens the record it became (planning/README.md › `was`).
  const old = data.p.was.get(id);
  const target = old ? refPath(old) : path;
  const [, section = '', rest = ''] = /^\/([^/]+)\/?(.*)$/.exec(target) ?? [];
  if (target === '/') view = <Milestones />;
  else if (section === 'etapa' && rest) view = <MilestoneDetail id={rest} />;
  else if (target === '/harta') view = <MapView params={params} />;
  else if (target === '/fluxuri') view = <Flows />;
  else if (section === 'epic') view = <EpicView n={num(rest)} />;
  else if (section === 'sarcina') view = <TaskView n={num(rest)} />;
  else if (target === '/intrebari') view = <Questions params={params} />;
  else if (section === 'intrebare') view = <QuestionDetail n={num(rest)} />;
  else if (target === '/legal') view = <Legal params={params} />;
  else if (section === 'legal') view = <LegalDetail n={num(rest)} />;
  else if (target === '/export') view = <Export />;
  else if (target === '/competitori') view = <Competitors params={params} />;
  else if (section === 'linie') view = <LineView line={Number(rest)} />;
  else if (section === 'capitol') view = <ChapterView n={Number(rest)} />;
  else if (/^CAT-\d+$/.test(id)) view = <CatalogueDetail id={id} />;
  else if (/^RAW-[A-Z]+-\d+$/.test(id)) view = <RawDetail id={id} />;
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

function ExportLink({ current }: { current: string }): ReactElement {
  const t = useT();
  const { count } = useEdits();
  return (
    <a href="#/export" aria-current={current === '/export' ? 'page' : undefined}>
      {t('navExport')}
      {count ? <span className="chip acc">{count}</span> : null}
    </a>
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
          <ExportLink current={current} />
        </nav>
        <div className="tools">
          <Search />
          <button
            type="button"
            className="pill"
            onClick={() => setLang(lang === 'ro' ? 'en' : 'ro')}
            aria-label={lang === 'ro' ? t('toEnglish') : t('toRomanian')}
            translate="no"
          >
            {t('langPill')}
          </button>
          <button
            type="button"
            className="pill"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`${t('theme')}: ${theme === 'dark' ? t('themeLight') : t('themeDark')}`}
          >
            {theme === 'dark' ? '☾' : '☀'}
          </button>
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
  const [lang, setLangState] = useState<Lang>(() => (readStored('reps-plan-lang') === 'en' ? 'en' : 'ro'));
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = readStored('reps-plan-theme');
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
    if (readStored('reps-plan-theme')) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => setThemeState(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([loadPlan(), loadPlanning()])
      .then(([plan, planning]) => {
        if (live) setData(index(plan, planning));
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
          writeStored('reps-plan-lang', l);
        },
        theme,
        setTheme: (th: Theme) => {
          setThemeState(th);
          writeStored('reps-plan-theme', th);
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
      <EditsProvider planning={value.data.planning}>
        <Shell />
      </EditsProvider>
    </AppContext.Provider>
  );
}
