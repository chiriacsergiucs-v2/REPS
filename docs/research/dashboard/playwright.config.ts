import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Test the standalone production dashboard without a product build, backend or credentials.
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4174/RitM/dashboard/plan/', browserName: 'chromium', trace: 'off' },
  webServer: {
    cwd: fileURLToPath(new URL('../../../', import.meta.url)),
    command:
      'pnpm exec vite preview docs/research/dashboard/app --config docs/research/dashboard/app/vite.config.ts --port 4174 --strictPort',
    url: 'http://localhost:4174/RitM/dashboard/plan/',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
