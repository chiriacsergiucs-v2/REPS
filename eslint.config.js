// ESLint flat config (WP-011; QG-02, QG-04, QG-05, QG-07). Run with `--max-warnings 0` (D-607): every rule is an error.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// QG-05: production client code logs only through the allowlisted error-kind logger (created by WP-071).
const LOGGER_FILES = ['apps/web/src/platform/logger.ts'];

// No raw HTML APIs (ADR-021, TH-033): untrusted text never reaches the DOM as markup.
const RAW_HTML = [
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'Raw HTML is not allowed; render text through React.',
  },
  {
    selector: 'AssignmentExpression > MemberExpression.left[property.name=/^(innerHTML|outerHTML)$/]',
    message: 'Raw HTML is not allowed; set textContent or render through React.',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(insertAdjacentHTML|createContextualFragment|write|writeln)$/]',
    message: 'Raw HTML APIs (insertAdjacentHTML, createContextualFragment, document.write) are not allowed.',
  },
  {
    selector: "CallExpression[callee.property.name='parseFromString']",
    message: 'DOMParser.parseFromString is a raw HTML API and is not allowed.',
  },
];

// QG-07: visible text goes through t(); no text literal inside JSX.
const JSX_TEXT = [
  { selector: 'JSXText[value=/\\S/]', message: 'Visible text goes through t() (QG-07); no JSX text literals.' },
  {
    selector: 'JSXExpressionContainer > Literal[value=/\\S/]',
    message: 'Visible text goes through t() (QG-07); no string literals inside JSX.',
  },
  {
    selector: 'JSXExpressionContainer > TemplateLiteral',
    message: 'Visible text goes through t() (QG-07); no template literals inside JSX.',
  },
];

// Find-it tests locate elements by role and visible text only (docs/flow-05/ui-tests.md §2).
const FIND_IT_QUERIES = [
  {
    selector:
      'CallExpression[callee.property.name=/^(querySelector|querySelectorAll|getElementById|getElementsByClassName|getElementsByTagName)$/]',
    message: 'Find-it tests query by role and visible text, never by selector (ui-tests.md §2).',
  },
];

// EN-1 (domains.md › Enforcement; ADR-022): the V1 TypeScript matrix. tests/architecture/boundaries.test.ts re-checks
// the same matrix on the source text (EN-2) and requires this constant to equal its own and domains.md (EN-7).
export const DOMAIN_MATRIX = {
  identity: [],
  measurement: [],
  consent: [],
  food: [],
  strength: [],
  coaching: ['strength', 'food', 'consent'],
  transfer: ['strength', 'food'],
};
const SRC_DOMAINS = ['identity', 'consent', 'food', 'strength', 'coaching', 'transfer'];
const ALL_DOMAINS = [...Object.keys(DOMAIN_MATRIX), 'discovery', 'commerce'];
const alt = (names) => names.join('|');

/** A relative specifier that reaches any of `names` as a domain folder, or apps/web/src/app. */
const restrict = (names, message) => ({
  regex: `^\\.{1,2}/(?:\\.\\./)*(?:domains/)?(?:${alt(names)})(?:/|$)`,
  message,
});

const DOMAIN_BLOCKS = SRC_DOMAINS.map((domain) => {
  const forbidden = ALL_DOMAINS.filter((d) => d !== domain && !DOMAIN_MATRIX[domain].includes(d));
  const allowed = DOMAIN_MATRIX[domain];
  return {
    files: [`apps/web/src/domains/${domain}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            restrict(
              forbidden,
              `EN-1: ${domain} may import only ${allowed.join(', ') || 'no other domain'} (domains.md).`,
            ),
            {
              regex: `^\\.{1,2}/(?:\\.\\./)*(?:${alt(allowed.length ? allowed : ['$^'])})/(?!index\\.tsx?$)`,
              message: 'EN-3: another domain is reached only through its index.ts.',
            },
            {
              regex: '^\\.{1,2}/(?:\\.\\./)*app(?:/|$)',
              message: 'A domain never imports apps/web/src/app (ADR-022).',
            },
          ],
        },
      ],
    },
  };
});

// Layers (ADR-022 and its RV2-022 revision): platform and shared import no domain, no app and no UI kit; the UI kit
// imports no domain and no app; model files import no framework, UI kit, backend SDK or device storage (EN-4).
const LAYER_BLOCKS = [
  {
    files: ['apps/web/src/platform/**/*.{ts,tsx}', 'apps/web/src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            restrict(
              ['domains', 'app', 'ui-kit'],
              'apps/web/src/platform and apps/web/src/shared import no domain, app or UI kit.',
            ),
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/ui-kit/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            restrict(
              ['domains', 'app'],
              'apps/web/src/ui-kit imports apps/web/src/shared and i18n, never a domain or the app.',
            ),
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/domains/*/model/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:react|react-dom|@supabase/|dexie|idb)',
              message: 'EN-4: model code is pure (no React, SDK or storage).',
            },
            {
              regex: '(?:^|/)(?:ui-kit|platform|app)(?:/|$)',
              message: 'EN-4: model code imports only the kernel in apps/web/src/shared.',
            },
          ],
        },
      ],
    },
  },
];

// EN-5: network APIs only in apps/web/src/platform/backend (also checked by tests/architecture/network.test.ts).
const NETWORK = [
  {
    selector: "CallExpression[callee.name='fetch']",
    message: 'EN-5: requests go through apps/web/src/platform/backend.',
  },
  {
    selector: "CallExpression[callee.property.name='fetch']",
    message: 'EN-5: requests go through apps/web/src/platform/backend.',
  },
  {
    selector: 'NewExpression[callee.name=/^(XMLHttpRequest|WebSocket|EventSource)$/]',
    message: 'EN-5: requests go through apps/web/src/platform/backend.',
  },
  {
    selector: "CallExpression[callee.property.name='sendBeacon']",
    message: 'EN-5: requests go through apps/web/src/platform/backend.',
  },
];

// D-WS-59: network APIs in the plan dashboard only in its adapter (also checked by
// tests/architecture/dashboard-network.test.ts).
const DASHBOARD_NETWORK = NETWORK.map((rule) => ({
  ...rule,
  message: 'D-WS-59: dashboard requests go through docs/research/dashboard/app/src/network.ts.',
}));

export default defineConfig(
  {
    ignores: [
      'dist/',
      'apps/*/dist/',
      'node_modules/',
      '.pnpm-store/',
      'coverage/',
      'reports/',
      // Stage artifacts are documents; the plan dashboard (docs/research/dashboard/README.md) is code, linted like the
      // app, so docs/ is ignored level by level and that folder re-included (a path under an ignored directory cannot
      // be re-included).
      'docs/*',
      '!docs/research/',
      'docs/research/*',
      '!docs/research/dashboard/',
      'docs/research/dashboard/app/dist/',
      'docs/research/dashboard/app/public/',
      'goals/',
      '.claude/worktrees/',
      // Vendored third-party skills, copied unchanged (D-717, .claude/vendored-skills.json).
      '.claude/skills/taste-skill/',
      '.claude/skills/composition-patterns/',
      '.claude/skills/deploy-to-vercel/',
      '.claude/skills/react-best-practices/',
      '.claude/skills/react-native-skills/',
      '.claude/skills/react-view-transitions/',
      '.claude/skills/vercel-cli-with-tokens/',
      '.claude/skills/vercel-optimize/',
      '.claude/skills/web-design-guidelines/',
      '.claude/skills/writing-guidelines/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-ignore': true, 'ts-nocheck': true, 'ts-expect-error': 'allow-with-description' },
      ],
      'no-console': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT, ...NETWORK],
    },
  },
  {
    // The plan dashboard app: browser code with the same raw-HTML and hook rules; its labels live in its own Romanian
    // and English copy table (app/src/copy.ts), so the t() literal rule of QG-07 does not apply to it.
    files: ['docs/research/dashboard/app/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-syntax': ['error', ...RAW_HTML, ...DASHBOARD_NETWORK],
    },
  },
  {
    files: ['docs/research/dashboard/app/src/network.ts'],
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML] },
  },
  {
    files: ['docs/research/dashboard/build-data.mjs', 'docs/research/dashboard/app/vite.config.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
  {
    files: ['apps/web/src/platform/backend/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT] },
  },
  ...DOMAIN_BLOCKS,
  ...LAYER_BLOCKS,
  {
    // The service worker template (WP-029): a classic worker script, written to apps/web/dist/sw.js by vite.config.ts.
    files: ['apps/web/src/app/pwa/sw.js'],
    languageOptions: { globals: { ...globals.serviceworker, __RITM_PRECACHE__: 'readonly' }, sourceType: 'script' },
    rules: { 'no-restricted-syntax': ['error', ...NETWORK] },
  },
  { files: LOGGER_FILES, rules: { 'no-console': 'off' } },
  {
    files: ['tests/**/*.{ts,tsx,mjs}', 'e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML] },
  },
  {
    files: ['tests/find-it/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML, ...FIND_IT_QUERIES] },
  },
  {
    // Repository tools print their results; they never ship to the client.
    files: ['scripts/**/*.{js,mjs}', '*.config.{js,ts}', 'eslint.config.js', 'tests/build/**/*.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
);
