#!/usr/bin/env node
// Generates docs/flow-08/dashboard.html from docs/flow-02/features.json (and work-packages.json when present).
// The dashboard is a derived view: it embeds the source hash; `--check` fails when the HTML is stale. When
// docs/flow-08/screens/screens.json exists (written by e2e/screens.capture.spec.ts), a "First screens" section shows
// its PNGs, which the Pages workflow copies next to the page (published at /REPS/dashboard-technical/).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FEATURES = 'docs/flow-02/features.json';
const WPS = 'docs/flow-07/work-packages.json';
const OUT = 'docs/flow-08/dashboard.html';
const SCREENS = 'docs/flow-08/screens/screens.json';
const featuresRaw = readFileSync(FEATURES, 'utf8');
const wpsRaw = existsSync(WPS) ? readFileSync(WPS, 'utf8') : '[]';
const screensRaw = existsSync(SCREENS) ? readFileSync(SCREENS, 'utf8') : '[]';
const hash = createHash('sha256').update(featuresRaw).update(wpsRaw).update(screensRaw).digest('hex');
const esc = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const screens = JSON.parse(screensRaw);
const screensHtml = screens.length
  ? `<section id="screens" aria-labelledby="screens-h"><h2 id="screens-h">First screens</h2>
<p>Captured from the production build against the local backend (Romanian UI, phone 390 px and desktop 1280 px). The app itself is published at <a href="../">/REPS/</a> against the staging backend (test data only; production is skipped for now).</p>
${screens
  .map(
    (s) =>
      `<figure><figcaption>${esc(s.caption)}</figcaption><div class="shots">${s.files
        .map(
          (f) =>
            `<a href="screens/${esc(f)}"><img src="screens/${esc(f)}" alt="${esc(s.caption)}, ${esc(f.match(/-(\d+)\.png$/)?.[1] ?? '')} px" loading="lazy"></a>`,
        )
        .join('')}</div></figure>`,
  )
  .join('\n')}
</section>`
  : '';
const resolver = readFileSync('scripts/scope/resolver.mjs', 'utf8').replace(/^export /gm, '');

const rows = JSON.parse(featuresRaw).map((f) => ({
  id: f.id,
  name: f.name,
  domain: f.domain,
  classification: f.classification,
  score: f.weightedScore,
  coverage: f.scoreCoverage,
  dependsOn: f.dependsOn ?? [],
  confidence: f.confidence,
  phase: f.phase,
  setupSteps: f.setup?.steps ?? null,
  accounts: f.setup?.accounts ?? null,
  complexity: f.complexity ?? {},
  openDecisions: f.openDecisions ?? [],
  classificationReason: f.classificationReason,
  uxBenefit: f.uxBenefit,
}));
const wpByFeature = {};
for (const wp of JSON.parse(wpsRaw))
  for (const id of wp.featureIds ?? [])
    (wpByFeature[id] ??= []).push({ id: wp.id, blockedBy: wp.blockedBy ?? [], size: wp.size });

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="source-hash" content="${hash}">
<title>Ritm V1 — feature selection dashboard</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#1b1b1f;--mut:#5b5b66;--line:#d9d9e0;--acc:#1f5fbf;--warn:#9a3b00;--ok:#1d6b2f}
@media (prefers-color-scheme:dark){:root{--bg:#141418;--fg:#ececf1;--mut:#a3a3ad;--line:#33333b;--acc:#8ab4ff;--warn:#ffb27a;--ok:#7fd08f}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
header,main{max-width:1280px;margin:auto;padding:16px}h1{font-size:1.3rem;margin:0 0 4px}p{margin:4px 0;color:var(--mut)}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:12px 0}label{display:flex;flex-direction:column;font-size:.8rem;color:var(--mut)}
select,input[type=search],button{font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
button{cursor:pointer}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--acc);outline-offset:1px}
.wrap{overflow-x:auto;border:1px solid var(--line);border-radius:8px}table{border-collapse:collapse;width:100%;min-width:900px}
th,td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{position:sticky;top:0;background:var(--bg);font-size:.8rem}
td:nth-child(2){white-space:nowrap}td.num{text-align:right;font-variant-numeric:tabular-nums}.tag{font-size:.75rem;padding:1px 6px;border-radius:10px;border:1px solid var(--line);white-space:nowrap}
.inel{color:var(--warn)}.el{color:var(--ok)}#panel{margin-top:16px;border:1px solid var(--line);border-radius:8px;padding:12px}
#panel h2,#screens h2{font-size:1.05rem;margin:0 0 8px}
#screens{margin-top:16px}#screens figure{margin:12px 0;border:1px solid var(--line);border-radius:8px;padding:8px}#screens figcaption{font-weight:600;margin-bottom:6px}
.shots{display:flex;gap:12px;align-items:flex-start;overflow-x:auto}.shots img{display:block;height:360px;width:auto;border:1px solid var(--line);border-radius:6px}code{font-size:.85rem}ol,ul{margin:4px 0 8px 20px;padding:0}
</style>
</head>
<body>
<header>
<h1>Ritm V1 — feature selection dashboard</h1>
<p>Derived view of <code>docs/flow-02/features.json</code> (source hash <code>${hash.slice(0, 12)}</code>). Eligibility is not approval: selecting features here records nothing. The owner's selection is made in FLOW 10.</p>
<div class="bar" role="search">
<label>Search<input id="q" type="search" placeholder="id or name"></label>
<label>Classification<select id="cls"><option value="">all</option></select></label>
<label>Domain<select id="dom"><option value="">all</option></select></label>
<button id="selEligible" type="button">Select all eligible</button>
<button id="clear" type="button">Clear selection</button>
</div>
<p id="count" aria-live="polite"></p>
</header>
<main>
<div class="wrap"><table aria-label="Features">
<thead><tr><th scope="col">Select</th><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Domain</th><th scope="col">Classification</th><th scope="col">Score</th><th scope="col">Coverage</th><th scope="col">Setup steps</th><th scope="col">Impl.</th><th scope="col">Depends on</th><th scope="col">Work packages</th><th scope="col">Open decisions</th></tr></thead>
<tbody id="rows"></tbody></table></div>
<section id="panel" aria-live="polite"><h2>Scope resolution</h2><p>Select features to see their dependency closure.</p></section>
${screensHtml}
</main>
<script>
${resolver}
const FEATURES = ${JSON.stringify(rows)};
const WP = ${JSON.stringify(wpByFeature)};
const sel = new Set();
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
for (const [id, key] of [['cls', 'classification'], ['dom', 'domain']])
  for (const v of [...new Set(FEATURES.map((f) => f[key]))].sort()) $(id).insertAdjacentHTML('beforeend', '<option>' + esc(v) + '</option>');
function render() {
  const q = $('q').value.toLowerCase(), c = $('cls').value, d = $('dom').value;
  const shown = FEATURES.filter((f) => (!c || f.classification === c) && (!d || f.domain === d) && (!q || (f.id + ' ' + f.name).toLowerCase().includes(q)));
  $('count').textContent = shown.length + ' of ' + FEATURES.length + ' features shown; ' + sel.size + ' selected.';
  $('rows').innerHTML = shown.map((f) => '<tr><td><input type="checkbox" aria-label="Select ' + esc(f.id) + '" data-id="' + esc(f.id) + '"' + (sel.has(f.id) ? ' checked' : '') + '></td>' +
    '<td>' + esc(f.id) + '</td><td>' + esc(f.name) + '</td><td>' + esc(f.domain) + '</td>' +
    '<td><span class="tag ' + (ELIGIBLE.has(f.classification) ? 'el' : 'inel') + '" title="' + esc(f.classificationReason) + '">' + esc(f.classification) + '</span></td>' +
    '<td class="num">' + (f.score ?? '—') + '</td><td class="num">' + (f.coverage ?? '—') + '</td><td class="num">' + (f.setupSteps ?? '—') + '</td>' +
    '<td>' + esc(f.complexity.implementation ?? '—') + '</td><td>' + esc(f.dependsOn.join(', ')) + '</td>' +
    '<td>' + esc((WP[f.id] ?? []).map((w) => w.id + (w.blockedBy.length ? ' (blocked: ' + w.blockedBy.join(', ') + ')' : '')).join('; ') || '—') + '</td>' +
    '<td>' + esc(f.openDecisions.join(', ')) + '</td></tr>').join('');
  panel();
}
function panel() {
  if (!sel.size) { $('panel').innerHTML = '<h2>Scope resolution</h2><p>Select features to see their dependency closure.</p>'; return; }
  const r = resolveScope(FEATURES, [...sel]);
  const name = (id) => esc(id + ' ' + (FEATURES.find((f) => f.id === id)?.name ?? ''));
  $('panel').innerHTML = '<h2>Scope resolution</h2>' +
    '<p><strong>' + (r.releasable ? 'Resolvable: every feature in the closure is eligible.' : 'Not releasable as selected.') + '</strong> ' + r.closure.length + ' features in the closure, ' + r.added.length + ' added as dependencies.</p>' +
    (r.issues.length ? '<h3>Ineligible features in the closure</h3><ul>' + r.issues.map((i) => '<li class="inel">' + name(i.id) + ' — ' + esc(i.classification) + ': ' + esc(i.reason) + '</li>').join('') + '</ul>' : '') +
    (r.cycles.length ? '<h3>Cycles</h3><ul>' + r.cycles.map((c) => '<li>' + esc(c.join(' → ')) + '</li>').join('') + '</ul>' : '') +
    (r.added.length ? '<h3>Added dependencies and why</h3><ul>' + r.added.map((id) => '<li>' + name(id) + ' — via ' + esc(explain(r, id).join(' → ')) + '</li>').join('') + '</ul>' : '') +
    (r.order.length ? '<h3>Build order (dependencies first)</h3><ol>' + r.order.map((id) => '<li>' + name(id) + '</li>').join('') + '</ol>' : '');
}
$('rows').addEventListener('change', (e) => { const id = e.target.dataset.id; if (!id) return; e.target.checked ? sel.add(id) : sel.delete(id); $('count').textContent = ''; render(); });
for (const id of ['q', 'cls', 'dom']) $(id).addEventListener('input', render);
$('selEligible').addEventListener('click', () => { FEATURES.filter((f) => ELIGIBLE.has(f.classification)).forEach((f) => sel.add(f.id)); render(); });
$('clear').addEventListener('click', () => { sel.clear(); render(); });
render();
</script>
</body>
</html>
`;

if (process.argv.includes('--check')) {
  const cur = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (cur !== html) {
    console.error('FAIL dashboard is stale: run node scripts/build-dashboard.mjs');
    process.exit(1);
  }
  console.log('dashboard: up to date');
} else {
  writeFileSync(OUT, html);
  console.log(`wrote ${OUT} (${rows.length} features, source hash ${hash.slice(0, 12)})`);
}
