// App entry (ADR-003): tokens and styles, the composition root, and the service worker in production (WP-029). Inside a
// frame only the refusal renders and no service worker registers (T-188, WP-071).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@reps/tokens/web.css';
import '@reps/tokens/themes.css';
import './ui-kit/fonts.css';
import './ui-kit/tokens.css';
import './ui-kit/base.css';
import './ui-kit/controls.css';
import './ui-kit/content.css';
import './ui-kit/kit.css';
import './ui-kit/shell.css';
import './ui-kit/screens.css';
import './app/dashboard/dashboard.css';
import './ui-kit/designs.css';
import { App } from './app/App.tsx';
import { FrameRefusal, isFramed } from './app/FrameGuard.tsx';
import { productionParts } from './app/production.tsx';
import { defaultServices } from './app/production-services.ts';
import { registerServiceWorker } from './app/pwa/update.ts';
import { applyAppearance } from './platform/appearance/index.ts';
import { setupPlatform } from './platform/setup.ts';

// First, before anything touches the backend: registers the browser implementations of the platform packages and takes
// the sign-in link from the address (ADR-032, Task 704).
setupPlatform();

// Before the first paint, so the chosen mode and surface show without a flash (Task 694, ADR-031).
applyAppearance();
const container = document.getElementById('root');
if (container) {
  const framed = isFramed(window);
  createRoot(container).render(
    <StrictMode>{framed ? <FrameRefusal /> : <App parts={productionParts} services={defaultServices} />}</StrictMode>,
  );
  if (!framed) registerServiceWorker();
}
