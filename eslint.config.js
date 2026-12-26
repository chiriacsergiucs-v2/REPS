// ESLint flat config (WP-011; QG-02, QG-04, QG-05, QG-07). Run with `--max-warnings 0` (D-607): every rule is an error.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// QG-05: production client code logs only through the allowlisted error-kind logger (created by WP-071).
const LOGGER_FILES = ['packages/shared/src/logger.ts'];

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

// ADR-032 (Task 704): the platform-neutral packages (shared, i18n, device, backend) hold no browser or DOM code; the web
// app hands them its window, storage and build variables (apps/web/src/platform/setup.ts). No browser global, no
// `globalThis.<browser global>` and no `import.meta`.
const BROWSER_GLOBALS = [
  'window',
  'document',
  'navigator',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'location',
  'history',
  'self',
];
const NO_DOM = [
  {
    selector: `MemberExpression[object.name='globalThis'][property.name=/^(${BROWSER_GLOBALS.join('|')}|IDBFactory|caches|screen)$/]`,
    message: 'ADR-032: platform-neutral packages use no browser global; the web app injects it (platform/setup.ts).',
  },
  {
    selector: 'MetaProperty',
    message: 'ADR-032: platform-neutral packages do not read import.meta; settings are injected.',
  },
];
const PACKAGE_FILES = ['packages/*/src/**/*.{ts,tsx}'];
// ADR-041: @reps/app-core takes @reps/backend by `import type` only.
const APP_CORE_BACKEND = {
  selector: 'ImportDeclaration[source.value=/^@reps\\/backend/][importKind!="type"]',
  message: 'ADR-041: @reps/app-core imports @reps/backend types only (`import type`).',
};

// QG-07: visible text goes through t(); no text literal inside JSX or in a prop that carries text. A literal shaped like
// a message key ('legal.data.title') is allowed: the component passes it to t(), which the type check holds to real keys.
// A literal with no letter (an icon such as '★' or '⋯') is not text.
const TEXT_PROPS =
  '/^(label|title|subtitle|text|message|hint|heading|caption|placeholder|alt|aria-label|aria-description|aria-roledescription|aria-valuetext)$|(Label|Text|Title|Hint)$/';
const PROP_TEXT = 'Literal[value=/[A-Za-zĂÂÎȘȚăâîșț]/][value!=/^[a-z][A-Za-z0-9_-]*([.][A-Za-z0-9_-]+)+$/]';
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
  {
    selector: `JSXAttribute[name.name=${TEXT_PROPS}] > ${PROP_TEXT}`,
    message: 'Visible text goes through t() (QG-07); no text literal in a prop.',
  },
  {
    selector: `JSXAttribute[name.name=${TEXT_PROPS}] > JSXExpressionContainer > :matches(ConditionalExpression, LogicalExpression) > ${PROP_TEXT}`,
    message: 'Visible text goes through t() (QG-07); no text literal in a prop.',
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
  social: [],
};
const SRC_DOMAINS = Object.keys(DOMAIN_MATRIX);
const ALL_DOMAINS = [...SRC_DOMAINS, 'discovery', 'commerce'];
const alt = (names) => names.join('|');

/** A relative specifier that reaches any of `names` as a domain folder, or apps/web/src/app. */
const restrict = (names, message) => ({
  regex: `^\\.{1,2}/(?:\\.\\./)*(?:domains/)?(?:${alt(names)})(?:/|$)`,
  message,
});

// Since Task 704b (ADR-032) a domain is two places: the platform-neutral package `@reps/domain-<d>`
// (packages/domain-<d>/src: `model/` and `data/`) and its screens (apps/web/src/domains/<d>/ui, composed by
// apps/web/src/domains/<d>/index.ts). EN-1 and EN-3 are decided on the package name: another domain is reached only as
// `@reps/domain-<x>` (its root), never `/model` or `/data`.
const domainEdgePatterns = (domain) => {
  const allowed = DOMAIN_MATRIX[domain];
  const forbidden = ALL_DOMAINS.filter((d) => d !== domain && !allowed.includes(d));
  return [
    {
      regex: `^@reps/domain-(?:${alt(forbidden)})(?:/|$)`,
      message: `EN-1: ${domain} may import only ${allowed.join(', ') || 'no other domain'} (domains.md).`,
    },
    {
      regex: `^@reps/domain-(?!${domain}(?:/|$))[a-z]+/`,
      message:
        'EN-3: another domain is reached only through its package root, @reps/domain-<x>, never /model or /data.',
    },
  ];
};

// The domain package: no UI, no app, no kit, no platform, no framework or backend SDK, and only the packages the code
// needs; its dependency edges are the matrix (tests/architecture/boundaries.test.ts reads package.json).
const DOMAIN_PACKAGE_BLOCKS = SRC_DOMAINS.map((domain) => {
  const allowed = DOMAIN_MATRIX[domain];
  const packages = ['shared', 'backend', 'device', `domain-${domain}`, ...allowed.map((d) => `domain-${d}`)];
  return {
    files: [`packages/domain-${domain}/src/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...domainEdgePatterns(domain),
            restrict(
              ['domains', 'app', 'ui-kit', 'platform', 'ui'],
              `@reps/domain-${domain} imports no UI, app, UI kit or platform (ADR-032).`,
            ),
            {
              regex: '(?:^|/)(?:apps|packages)/',
              message: `@reps/domain-${domain} reaches another package only by its name.`,
            },
            {
              regex: `^@reps/(?!(?:${alt(packages)})(?:/|$))`,
              message: `@reps/domain-${domain} imports only ${packages.map((n) => `@reps/${n}`).join(', ')} (ADR-032).`,
            },
            {
              regex: '^(?:react|react-dom|@supabase/)',
              message: 'Domain packages import no UI framework and no backend SDK (only @reps/backend does).',
            },
          ],
        },
      ],
    },
  };
});

// The web side of a domain (its screens and composition): EN-1 and EN-3 on the package names, relative reaches into
// another domain's folder only through its index, and never the app.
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
            ...domainEdgePatterns(domain),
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

// EN-4: a model file imports only @reps/shared and other domains' root (its edges); it sees no `data/` or `ui/`.
const MODEL_BLOCKS = SRC_DOMAINS.map((domain) => {
  const allowed = DOMAIN_MATRIX[domain].map((d) => `domain-${d}`);
  return {
    files: [`packages/domain-${domain}/src/model/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...domainEdgePatterns(domain),
            {
              regex: '^(?:react|react-dom|@supabase/|dexie|idb)',
              message: 'EN-4: model code is pure (no React, SDK or storage).',
            },
            {
              regex: `^@reps/(?!(?:${alt(['shared', ...allowed])})(?:/|$))`,
              message: 'EN-4: model code imports only the kernel, @reps/shared (and other domains’ root).',
            },
            {
              regex: '(?:^|/)(?:ui-kit|platform|app|ui|data)(?:/|$)',
              message: 'EN-4: model code imports only the kernel, @reps/shared.',
            },
          ],
        },
      ],
    },
  };
});

// Layers (ADR-022 and its RV2-022 revision): platform and shared import no domain, no app and no UI kit; the UI kit
// imports no domain and no app; model files import no framework, UI kit, backend SDK or device storage (EN-4).
// Since Task 704 the kernel, the copy, the device port and the backend door are workspace packages (ADR-032): each imports
// only the packages in PACKAGE_EDGES (mirrored by tests/architecture/rules.ts), no domain, no app, no UI kit, and only
// `backend` the backend SDK.
// Task 705 adds `tokens` (pure data and types) here; `ui-native` (React Native kit) has its own block below.
const PACKAGE_EDGES = { shared: [], i18n: ['shared'], device: ['shared'], backend: ['shared', 'device'], tokens: [] };
const PACKAGE_BLOCKS = Object.entries(PACKAGE_EDGES).map(([name, allowed]) => ({
  files: [`packages/${name}/src/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          restrict(
            ['domains', 'app', 'ui-kit', 'platform'],
            `@reps/${name} imports no domain, app, UI kit or platform.`,
          ),
          { regex: '(?:^|/)(?:apps|packages)/', message: `@reps/${name} reaches another package only by its name.` },
          {
            regex: `^@reps/(?!(?:${alt([name, ...allowed])})(?:/|$))`,
            message: `@reps/${name} imports only ${['itself', ...allowed.map((n) => `@reps/${n}`)].join(', ')} (ADR-032).`,
          },
          {
            regex: name === 'backend' ? '^(?:react|react-dom)(?:/|$)' : '^(?:react|react-dom|@supabase/)',
            message: 'Platform-neutral packages import no UI framework, and only @reps/backend the backend SDK.',
          },
        ],
      },
    ],
  },
}));

// Task 705 (ADR-032): the React Native kit. Like the other packages it imports no domain, no app and no backend, device or
// copy package (text comes in through props, QG-07); it imports @reps/tokens, react, react-native, its safe-area
// library and react-native-svg, and no DOM library or backend SDK. tests/architecture/rules.ts mirrors this (PACKAGE_EDGES, PACKAGE_EXTERNALS).
const UI_NATIVE_BLOCK = {
  files: ['packages/ui-native/src/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          restrict(
            ['domains', 'app', 'ui-kit', 'platform'],
            '@reps/ui-native imports no domain, app, UI kit or platform.',
          ),
          { regex: '(?:^|/)(?:apps|packages)/', message: '@reps/ui-native reaches another package only by its name.' },
          {
            regex: '^@reps/(?!(?:ui-native|tokens)(?:/|$))',
            message: '@reps/ui-native imports only itself and @reps/tokens (ADR-032); its text comes in through props.',
          },
          {
            regex: '^(?:react-dom|@supabase/)',
            message: '@reps/ui-native imports no DOM library and no backend SDK.',
          },
        ],
      },
    ],
  },
};

const LAYER_BLOCKS = [
  ...PACKAGE_BLOCKS,
  UI_NATIVE_BLOCK,
  {
    files: ['apps/web/src/platform/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            restrict(['domains', 'app', 'ui-kit'], 'apps/web/src/platform imports no domain, app or UI kit.'),
            { regex: '^@reps/domain-', message: 'apps/web/src/platform imports no domain (ADR-022, ADR-032).' },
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
              'apps/web/src/ui-kit imports @reps/shared and @reps/i18n, never a domain or the app.',
            ),
            {
              regex: '^@reps/(?:backend|device|domain-)',
              message: 'apps/web/src/ui-kit imports only @reps/shared and @reps/i18n (RV2-022, ADR-032).',
            },
          ],
        },
      ],
    },
  },
  {
    // The app shell reaches a domain through apps/web/src/domains/<d>/index.ts or its package root (EN-3), never a subpath.
    files: ['apps/web/src/app/**/*.{ts,tsx}', 'apps/web/src/main.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@reps/domain-[a-z]+/',
              message:
                'EN-3: another area reaches a domain only through its index or @reps/domain-<x>, never /model or /data.',
            },
          ],
        },
      ],
    },
  },
];

// EN-5: network APIs only in packages/backend (also checked by tests/architecture/network.test.ts).
const NETWORK = [
  {
    selector: "CallExpression[callee.name='fetch']",
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    selector: "CallExpression[callee.property.name='fetch']",
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    selector: 'NewExpression[callee.name=/^(XMLHttpRequest|WebSocket|EventSource)$/]',
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    // An alias of the global (`const f = fetch`, `window.fetch.bind(...)`) passes the two call selectors above.
    selector:
      "Identifier[name='fetch']:matches(VariableDeclarator > .init, AssignmentExpression > .right, CallExpression > .arguments, Property > .value, LogicalExpression > *, ConditionalExpression > *, MemberExpression > .object)",
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    selector:
      'MemberExpression[object.name=/^(window|globalThis|self|global)$/][property.name="fetch"]:not(CallExpression > .callee)',
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    // expo-file-system transfers.
    selector:
      'CallExpression[callee.property.name=/^(downloadAsync|downloadFileAsync|uploadAsync|createUploadTask|createDownloadTask|createDownloadResumable)$/]',
    message: 'EN-5: requests go through packages/backend.',
  },
  {
    selector: "CallExpression[callee.property.name='sendBeacon']",
    message: 'EN-5: requests go through packages/backend.',
  },
];

// Task 705 (ADR-032): the mobile app. React Native globals, not the DOM; the same text, network and log rules as the web
// app; @reps/backend and @reps/device only from src/platform (EN-5, the native counterpart of apps/web/src/platform).
const MOBILE_FILES = ['apps/mobile/app/**/*.{ts,tsx}', 'apps/mobile/src/**/*.{ts,tsx}'];
const MOBILE_COMMON_PATTERNS = [
  { regex: '^@supabase/', message: 'EN-5: only @reps/backend imports the backend SDK.' },
  { regex: '(?:^|/)apps/web/', message: 'apps/mobile never imports apps/web.' },
  {
    regex: '^@reps/domain-[a-z]+/',
    message: 'EN-3: another area reaches a domain only through @reps/domain-<x>, never /model or /data.',
  },
];
const MOBILE_NO_DOOR = {
  regex: '^@reps/(?:backend|device)(?:/|$)',
  message: 'EN-5: @reps/backend and @reps/device are imported only from apps/mobile/src/platform.',
};
const MOBILE_BLOCKS = [
  {
    files: MOBILE_FILES,
    languageOptions: { globals: { __DEV__: 'readonly', process: 'readonly' } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT, ...NETWORK],
      'no-restricted-globals': [
        'error',
        ...BROWSER_GLOBALS.map((name) => ({
          name,
          message: 'ADR-032: the mobile app runs on React Native; it uses no browser global.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [MOBILE_NO_DOOR, ...MOBILE_COMMON_PATTERNS],
        },
      ],
    },
  },
  // EN-1 in the app's domain folders: the matrix of the domain packages, for packages and sibling folders alike.
  ...SRC_DOMAINS.map((domain) => ({
    files: [`apps/mobile/src/features/${domain}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            MOBILE_NO_DOOR,
            ...MOBILE_COMMON_PATTERNS,
            ...domainEdgePatterns(domain).slice(0, 1),
            restrict(
              SRC_DOMAINS.filter((d) => d !== domain && !DOMAIN_MATRIX[domain].includes(d)),
              `EN-1: features/${domain} may import only its matrix edges (domains.md).`,
            ),
          ],
        },
      ],
    },
  })),
  {
    files: ['apps/mobile/src/platform/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: MOBILE_COMMON_PATTERNS }] },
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
      'apps/mobile/.expo/',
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
      '.claude/skills/archive-insights/',
      '.claude/skills/taste-skill/',
      '.claude/skills/ui-ux-pro-max/',
      '.claude/skills/impeccable/',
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
    files: ['apps/web/src/**/*.{ts,tsx}', 'apps/web/design/src/**/*.{ts,tsx}'],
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
    // The platform-neutral packages: no raw HTML, no visible-text literal, no browser global and no network API.
    files: PACKAGE_FILES,
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT, ...NO_DOM, ...NETWORK] },
  },
  {
    // ADR-041: shared, i18n, domain package roots and backend types.
    files: ['packages/app-core/src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT, ...NO_DOM, ...NETWORK, APP_CORE_BACKEND],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '(?:^|/)(?:apps|packages)/', message: '@reps/app-core reaches another package only by its name.' },
            {
              regex: '^@reps/(?!(?:app-core|shared|i18n|backend)(?:/|$)|domain-[a-z]+$)',
              message: '@reps/app-core imports only shared, i18n, backend types and domain package roots (ADR-041).',
            },
            { regex: '^(?:react|react-dom|react-native|@supabase/)', message: '@reps/app-core has no UI framework.' },
          ],
        },
      ],
    },
  },
  {
    // The one network door (EN-5): the only package that may make a request or import the backend SDK.
    files: ['packages/backend/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...RAW_HTML, ...JSX_TEXT, ...NO_DOM] },
  },
  {
    files: PACKAGE_FILES,
    rules: {
      'no-restricted-globals': [
        'error',
        ...BROWSER_GLOBALS.map((name) => ({
          name,
          message: 'ADR-032: platform-neutral packages use no browser global; the web app injects it.',
        })),
      ],
    },
  },
  ...DOMAIN_PACKAGE_BLOCKS,
  ...DOMAIN_BLOCKS,
  ...LAYER_BLOCKS,
  ...MOBILE_BLOCKS,
  ...MODEL_BLOCKS,
  {
    // The service worker template (WP-029): a classic worker script, written to apps/web/dist/sw.js by vite.config.ts.
    files: ['apps/web/src/app/pwa/sw.js'],
    languageOptions: { globals: { ...globals.serviceworker, __REPS_PRECACHE__: 'readonly' }, sourceType: 'script' },
    rules: { 'no-restricted-syntax': ['error', ...NETWORK] },
  },
  {
    // Task 705: Expo's tooling loads these two files as CommonJS (`require`, `module.exports`; Metro and the fingerprint
    // tool have no ESM config), so the CommonJS-import rule is off for exactly these files and no others.
    files: ['apps/mobile/metro.config.js', 'apps/mobile/fingerprint.config.js'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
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
    files: [
      'scripts/**/*.{js,mjs}',
      '*.config.{js,ts}',
      'apps/mobile/*.{js,ts}',
      'packages/tokens/scripts/*.mjs',
      'eslint.config.js',
      'tests/build/**/*.ts',
      'e2e/**/*.ts',
    ],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
);
