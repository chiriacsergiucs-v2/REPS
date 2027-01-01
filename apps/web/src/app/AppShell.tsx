// CMP-001 AppShell (navigation.md §1): skip link, top bar, status banner, primary navigation (signed in only),
// the update prompt, the route outlet in <main id="main">, and the toast region. Focus moves to the screen's h1 after
// a route change (the Reps design-system artifact).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { BackSlotContext, ToastProvider, ToastRegion } from '../ui-kit/index.ts';
import { PrimaryNav } from './PrimaryNav.tsx';
import { UpdatePrompt } from './pwa/UpdatePrompt.tsx';
import { UpdateRequired } from './pwa/UpdateRequired.tsx';
import { NAV_ITEMS, screenKey, screenQuery } from './routes.ts';
import { useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { RefusedSaveNotice } from './RefusedSaveNotice.tsx';
import { StatusBanner } from './StatusBanner.tsx';
import { TopBar } from './TopBar.tsx';

/** The screen's h1, skipping one that is detached or inside content React has hidden while a route suspends. */
function visibleHeading(main: HTMLElement): HTMLElement | null {
  for (const h1 of main.querySelectorAll<HTMLElement>('h1')) {
    if (h1.isConnected && !h1.closest('[hidden], [style*="display: none"]')) return h1;
  }
  return null;
}

export function AppShell({ children }: { children: ReactNode }): ReactElement {
  const { account, expired, updateRequired } = useServices();
  const { path, search } = useRouter();
  // A query can name another screen (the recipes tab and builder of SCR-072); a date step is not another screen.
  const screen = screenKey(path) + screenQuery(path, search);
  const online = useOnlineStatus();
  const mainRef = useRef<HTMLElement>(null);
  const firstScreen = useRef(screen);
  const [backSlot, setBackSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (screen === firstScreen.current) return;
    firstScreen.current = '';
    const main = mainRef.current;
    if (!main) return;
    const heading = visibleHeading(main);
    if (heading) {
      heading.focus();
      return;
    }
    main.focus();
    // A route chunk still loading (G-092) brings its h1 later: focus moves to it then, unless the user moved focus.
    const observer = new MutationObserver(() => {
      const h1 = visibleHeading(main);
      if (!h1) return;
      observer.disconnect();
      if (document.activeElement === main) h1.focus();
    });
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [screen]);

  const signedIn = account !== null;
  return (
    <ToastProvider routeKey={path}>
      <div className={signedIn ? 'shell shell--nav' : 'shell'}>
        {/* A followed hash link is a history step the router would read as a leave: focus moves without it. */}
        <a
          className="skip-link"
          href="#main"
          onClick={(event) => {
            event.preventDefault();
            mainRef.current?.focus();
          }}
        >
          {t('shell.skip')}
        </a>
        <TopBar signedIn={signedIn} backSlot={setBackSlot} />
        {signedIn ? <PrimaryNav items={NAV_ITEMS} path={path} /> : null}
        <div className="shell__content">
          <StatusBanner status={online ? (expired ? 'expired' : null) : 'offline'} />
          <UpdatePrompt />
          {account ? <RefusedSaveNotice accountId={account.id} /> : null}
          <main id="main" ref={mainRef} tabIndex={-1} className="main">
            <BackSlotContext.Provider value={backSlot}>
              {updateRequired ? <UpdateRequired /> : children}
            </BackSlotContext.Provider>
          </main>
        </div>
        <ToastRegion />
      </div>
    </ToastProvider>
  );
}
