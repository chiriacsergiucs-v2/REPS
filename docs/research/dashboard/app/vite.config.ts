// The plan dashboard (docs/research/dashboard/README.md): a separate Vite build published by .github/workflows/pages.yml
// at /REPS/dashboard-technical/plan/, beside the FLOW 08 docs dashboard. It is not part of the Reps app bundle: the
// service worker leaves every path under dashboard/ and dashboard-technical/ to the network (src/app/pwa/sw.js).
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/REPS/dashboard-technical/plan/',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
});
