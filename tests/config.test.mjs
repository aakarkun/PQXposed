// Small config guards: Node version, CI triggers, Permissions-Policy and the price bar markup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('package.json declares Node 22 or newer, matching CI', () => {
  assert.equal(JSON.parse(read('package.json')).engines.node, '>=22');
  assert.match(read('.github/workflows/ci.yml'), /node-version: 22/);
});

test('CI runs on pushes to main and on every pull request', () => {
  assert.match(read('.github/workflows/ci.yml'), /on:\n  push:\n    branches: \[main\]\n  pull_request:\n/);
});

test('Permissions-Policy has no obsolete interest-cohort entry', () => {
  const h = JSON.parse(read('vercel.json')).headers.flatMap(x => x.headers).find(x => x.key === 'Permissions-Policy');
  assert.ok(h);
  assert.doesNotMatch(h.value, /interest-cohort/);
});

test('the price bar is not a Tab stop on any page or in the PQIntel generator', () => {
  const html = d => readdirSync(new URL(`../${d}`, import.meta.url)).filter(f => f.endsWith('.html')).map(f => d ? `${d}/${f}` : f);
  const files = [...html(''), ...html('intel'), 'scripts/pqintel.mjs'].filter(f => read(f).includes('id="pricebar"'));
  assert.ok(files.includes('index.html') && files.includes('scripts/pqintel.mjs'));
  for (const f of files) {
    const src = read(f);
    assert.doesNotMatch(src, /id="pricebar"[^>]*tabindex/, f);
  }
});
