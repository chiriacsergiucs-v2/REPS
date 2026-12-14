import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const app = 'docs/research/dashboard/app --config docs/research/dashboard/app/vite.config.ts';
// DP-03: a second build configured for private planning. Its backend origin is never reachable: the tests answer it
// with a typed synthetic fixture (planning.spec.ts), so no backend or credentials are used. The key is a placeholder.
const planningOut = '../../../../dist/dashboard-planning-e2e';

// Test the standalone production dashboard without a product build, backend or credentials.
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174/RitM/dashboard/plan/', browserName: 'chromium', trace: 'off' },
  webServer: [
    {
      cwd: root,
      command: `pnpm exec vite preview ${app} --port 4174 --strictPort`,
      url: 'http://localhost:4174/RitM/dashboard/plan/',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      cwd: root,
      command: `pnpm run plan:data && pnpm exec vite build ${app} --outDir ${planningOut} --emptyOutDir && pnpm exec vite preview ${app} --outDir ${planningOut} --port 4175 --strictPort --bypass-lock`,
      env: {
        VITE_WORKSPACE_API_URL: 'http://127.0.0.1:54399',
        VITE_WORKSPACE_PUBLISHABLE_KEY: 'synthetic-e2e-placeholder',
      },
      url: 'http://localhost:4175/RitM/dashboard/plan/',
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
