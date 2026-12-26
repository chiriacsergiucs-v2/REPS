import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { featureDefines, switchDefines } from './apps/web/src/app/features.ts';

// Projects (ADR-017, test-matrix.md CI stages): `unit` runs in Node (S1), `ui` runs in jsdom (S2), `build` builds the
// production bundle and checks it (S4: T-177, T-178, T-201). `integration` runs against the local stack (S3) and is
// defined only under `pnpm test:integration` (REPS_INTEGRATION=1), so `pnpm test` never needs a running stack.
const integration = process.env.REPS_INTEGRATION === '1';
export default defineConfig({
  plugins: [react()],
  define: { ...featureDefines(), ...switchDefines() },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/**/*.test.{ts,mjs}'],
          exclude: ['tests/ui/**', 'tests/find-it/**', 'tests/build/**', 'tests/integration/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          // tests/security: the jsdom security tests are .tsx (T-182, T-188); its .ts tests run in `unit`.
          include: ['tests/ui/**/*.test.{ts,tsx}', 'tests/find-it/**/*.test.{ts,tsx}', 'tests/security/**/*.test.tsx'],
          setupFiles: ['tests/ui/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'build',
          environment: 'node',
          include: ['tests/build/**/*.test.ts'],
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
      ...(integration
        ? [
            {
              extends: true,
              test: {
                name: 'integration',
                environment: 'node',
                include: ['tests/integration/**/*.test.ts'],
                fileParallelism: false,
                sequence: { concurrent: false },
                testTimeout: 30_000,
              },
            },
          ]
        : []),
    ],
  },
});
