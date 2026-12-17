import { defineConfig } from '@playwright/test';

// Browser smoke on the production build (ADR-017, test-matrix.md S5). `pnpm build` runs first; the server is
// `pnpm preview`. Specs that need a GitHub Pages-like host or two builds start their own server (e2e/support).
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/REPS/', browserName: 'chromium', trace: 'off' },
  webServer: {
    command: 'pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173/REPS/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
