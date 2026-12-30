// Reads docs/ui-inventory/web-flows.md for both published dashboards, so the flows are written down once.
import { readFileSync } from 'node:fs';

const FILE = 'docs/ui-inventory/web-flows.md';

const plain = (s) => s.replace(/`/g, '').replace(/\s+/g, ' ').trim();

/** The text under a `## ` heading, as one paragraph. A missing heading fails the build. */
function section(text, heading) {
  const body = text.split(`\n## ${heading}\n`)[1]?.split('\n## ')[0];
  if (!body) throw new Error(`${FILE}: no "## ${heading}" section`);
  return plain(body);
}

export function webFlows(root = '.') {
  const text = readFileSync(`${root}/${FILE}`, 'utf8');
  const flows = text
    .split('\n')
    .filter((line) => line.startsWith('| ') && !/^\| (Flow |-)/.test(line))
    .map((line) => {
      const cells = line.split('|').slice(1, -1).map(plain);
      if (cells.length !== 5) throw new Error(`${FILE}: a flow row has ${cells.length} cells, expected 5: ${line}`);
      const [name, features, routes, status, tests] = cells;
      return { name, features, routes, status, tests };
    });
  if (flows.length === 0) throw new Error(`${FILE}: no flow rows`);
  return { flows, missing: section(text, 'Missing'), notReviewed: section(text, 'Not reviewed') };
}
