// Clickjacking defence (TH-026, RISK-007, T-188; WP-071). A meta-tag CSP cannot set `frame-ancestors` (ADR-018), and
// OD-3 has not picked a host that can send the header, so the default is the in-app frame check: inside any frame the
// app does not start. Only this refusal renders: no route, no session restore, no consent control to overlay. The app
// never frames itself, so every frame is a foreign one. The header half waits for OD-3 (docs/gaps.md G-080).
import type { ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';

/** True when the page runs inside a frame. A window whose `top` cannot be read is treated as framed. */
export function isFramed(win: { self: unknown; top: unknown }): boolean {
  try {
    return win.self !== win.top;
  } catch {
    return true;
  }
}

/** Shown instead of the app inside a frame. */
export function FrameRefusal(): ReactElement {
  return (
    <main className="screen screen--centred">
      <h1>{t('security.framed.title')}</h1>
      <p>{t('security.framed.body')}</p>
    </main>
  );
}
