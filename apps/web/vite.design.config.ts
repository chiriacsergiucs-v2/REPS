// The design lab (Task 920, ADR-056): a separate build into dist/design/, so shadcn and Tailwind never enter the app's
// bundle. It runs after the app's build, under the same content security policy, and the service worker leaves it alone.
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { cspContent } from './vite.config.ts';

export default defineConfig({
  root: resolve(import.meta.dirname, 'design'),
  base: '/REPS/design/',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'reps-design-headers',
      apply: 'build',
      transformIndexHtml: (html) =>
        html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${cspContent(null)}" />\n    <meta name="referrer" content="no-referrer" />`,
        ),
    },
  ],
  build: { outDir: resolve(import.meta.dirname, 'dist/design'), emptyOutDir: true },
});
