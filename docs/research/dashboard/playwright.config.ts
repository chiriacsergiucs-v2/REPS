import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const app = 'docs/research/dashboard/app --config docs/research/dashboard/app/vite.config.ts';

// Test the standalone production dashboard (built by `pnpm plan:build`) without a product build, backend or
// credentials: it reads only the datasets published next to it.
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174/RitM/dashboard-technical/plan/', browserName: 'chromium', trace: 'off' },
  webServer: [
    {
      cwd: root,
      command: `pnpm exec vite preview ${app} --port 4174 --strictPort`,
      url: 'http://localhost:4174/RitM/dashboard-technical/plan/',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
