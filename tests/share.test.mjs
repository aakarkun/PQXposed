// Share links (#btc:<address>), secret detection and the plain-language verdict/summary. Offline: no network.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { classify, looksSecret, parseShareHash, shareHash } from '../core.js';
import { verdictCopy, verdictSub, buildSummary, shortAddr } from '../verdict.js';
import { mockFetch, SOL_WALLET, SOL_PDA, BTC_P2WPKH, BTC_P2SH, ETH_EOA } from './_mock.mjs';

const TAPROOT = 'bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr';
const GENESIS = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const P2WSH = 'bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97';
const RAW_PK = '03678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb6';
const VALID = [['btc', GENESIS], ['btc', BTC_P2SH], ['btc', BTC_P2WPKH], ['btc', P2WSH], ['btc', TAPROOT], ['btc', RAW_PK], ['eth', ETH_EOA], ['sol', SOL_WALLET], ['sol', SOL_PDA]];
const SEED = 'abandon ability able about above absent absorb abstract absurd abuse access accident';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58str = n => Array.from({ length: n }, (_, i) => B58[(i * 7 + 3) % 58]).join('');
const SECRETS = {
  'seed phrase, spaces': SEED,
  'seed phrase, plus signs': SEED.replaceAll(' ', '+'),
  'seed phrase, hyphens': SEED.replaceAll(' ', '-'),
  '24-word seed phrase': `${SEED} ${SEED}`,
  'WIF uncompressed': '5' + b58str(50),
  'WIF compressed (K)': 'K' + b58str(51),
  'WIF compressed (L)': 'L' + b58str(51),
  '32-byte hex key': 'a'.repeat(64),
  '32-byte hex key with 0x': '0x' + 'B1'.repeat(32),
  'xprv': 'xprv' + b58str(107),
  'Solana secret key (base58)': b58str(88),
  'Solana secret key (JSON array)': `[${Array.from({ length: 64 }, (_, i) => i * 3 % 256).join(',')}]`,
};
let m;
afterEach(() => m && m.restore());

test('shareHash builds #chain:address with a lower-case chain', () => {
  assert.equal(shareHash('BTC', TAPROOT), `#btc:${TAPROOT}`);
  assert.equal(shareHash('eth', ETH_EOA), `#eth:${ETH_EOA}`);
});

test('every valid address round-trips through shareHash and parseShareHash', async () => {
  for (const [c, a] of VALID) {
    const p = await parseShareHash(shareHash(c, a));
    assert.equal(p.kind, 'ok', `${c}:${a}`);
    assert.equal(p.a, a);
    assert.equal(p.chain, c.toUpperCase());
    assert.deepEqual(p.r, await classify(a));
  }
});

test('prefix is case-insensitive, the address keeps its case, whitespace around it is trimmed', async () => {
  assert.equal((await parseShareHash(`#BTC:${TAPROOT}`)).a, TAPROOT);
  assert.equal((await parseShareHash(`#eth:${ETH_EOA}`)).a, ETH_EOA); // checksum case preserved
  assert.equal((await parseShareHash(`#sol:%20${SOL_WALLET}%0A`)).a, SOL_WALLET);
});

test('hashes that are not share links are left alone', async () => {
  for (const h of ['', '#', '#how', '#sources', '#check', '#top', '#portfolio', '#btc', '#bitcoin:abc']) assert.deepEqual(await parseShareHash(h), { kind: 'none' }, h);
  assert.deepEqual(await parseShareHash(undefined), { kind: 'none' });
});

test('invalid share links are rejected, and the input is never echoed', async () => {
  const bad = {
    'chain does not match the address': [`#eth:${TAPROOT}`, 'chain'],
    'bad checksum': ['#btc:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb', 'address'],
    'bad bech32 checksum': ['#btc:bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v3', 'address'],
    'testnet address': ['#btc:tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'testnet'],
    'wrong case on a case-sensitive address': [`#btc:${GENESIS.toLowerCase()}`, 'address'],
    'empty': ['#btc:', 'empty'],
    'malformed percent-encoding': ['#btc:%E0%A4%A', 'malformed'],
    'inner whitespace': ['#btc:bc1q%20abc', 'format'],
    'too long': [`#sol:${'1'.repeat(141)}`, 'format'],
    'script injection': ['#btc:%3Cimg%20src=x%20onerror=alert(1)%3E', 'format'],
  };
  for (const [name, [h, reason]] of Object.entries(bad)) {
    const p = await parseShareHash(h);
    assert.equal(p.kind, 'invalid', name);
    assert.equal(p.reason, reason, name);
    assert.ok(!('a' in p), name);
    const raw = h.slice(h.indexOf(':') + 1); let dec = raw; try { dec = decodeURIComponent(raw).trim(); } catch {}
    assert.ok(!dec || !JSON.stringify(p).includes(dec), `${name} must not echo the input`);
  }
});

test('secrets are detected, with and without a prefix, and never looked up or echoed', async () => {
  m = mockFetch();
  for (const [name, s] of Object.entries(SECRETS)) {
    assert.equal(looksSecret(s), true, name);
    for (const h of [`#btc:${encodeURIComponent(s)}`, `#eth:${encodeURIComponent(s)}`, `#${encodeURIComponent(s)}`]) {
      const p = await parseShareHash(h);
      assert.deepEqual(p, { kind: 'secret' }, `${name} ${h.slice(0, 12)}`);
    }
  }
  assert.equal(m.calls.length, 0, 'no network call for a secret');
});

test('real addresses and public keys are never flagged as secrets', () => {
  for (const [, a] of VALID) assert.equal(looksSecret(a), false, a);
  for (const s of ['', '   ', 'hello world', 'how it works', 'one two three four five six seven eight nine ten eleven']) assert.equal(looksSecret(s), false, s);
  assert.equal(looksSecret(null), false);
});

test('shortAddr keeps the first 6 and last 4 characters', () => {
  assert.equal(shortAddr(TAPROOT), 'bc1p5c…drcr');
  assert.equal(shortAddr(ETH_EOA), '0xd8dA…6045');
  assert.equal(shortAddr('short'), 'short');
});

const mon = t => new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const money = n => `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
const exposed = { a: TAPROOT, chain: 'BTC', r: { chain: 'BTC', type: 'Taproot (P2TR)', st: 'hot' }, exposed: true, bal: 0.42 };
const hidden = { a: BTC_P2WPKH, chain: 'BTC', r: { chain: 'BTC', type: 'Native SegWit (P2WPKH)', st: 'cond' }, exposed: false, bal: 0.0146 };
const pda = { a: SOL_PDA, chain: 'SOL', r: { chain: 'SOL', type: 'Program-derived address (off curve)', st: 'safe' }, exposed: false, bal: 0 };
const contract = { a: '0x00000000219ab540356cBB839Cbe05303d7705Fa', chain: 'ETH', r: { chain: 'ETH', st: 'cond' }, exposed: false, contract: true, bal: 1, note: 'This is a smart contract. It has no private key to steal.' };
const unknown = { a: BTC_P2WPKH, chain: 'BTC', r: { chain: 'BTC', st: 'cond' }, exposed: null, fail: 'busy' };
const ctx = { usd: 18174, since: { t: Date.UTC(2023, 4, 15), atLeast: false }, mon, money };

test('verdictCopy follows the existing exposure logic and never calls an unknown result safe', () => {
  assert.deepEqual(verdictCopy(exposed), { tone: 'bad', lead: 'Not safe:', rest: "this address's public key is on chain." });
  assert.deepEqual(verdictCopy(hidden), { tone: 'ok', lead: 'Safe for now:', rest: "this address's public key is still hidden." });
  assert.equal(verdictCopy(pda).tone, 'nokey');
  assert.equal(verdictCopy(contract).tone, 'nokey');
  assert.equal(verdictCopy(unknown).tone, 'na');
  assert.ok(!/safe/i.test(verdictCopy(unknown).lead + verdictCopy(unknown).rest));
  assert.equal(verdictCopy(exposed, { withChain: true }).rest, "this BTC address's public key is on chain.");
});

test('verdictCopy treats taproot_exposed as exposed, and does not need that state to exist', () => {
  const tr = (st, over = {}) => ({ ...exposed, r: { chain: 'BTC', type: 'Taproot (P2TR)', st }, state: st, ...over });
  // With the Taproot result state: assess() reports exposed true and carries state 'taproot_exposed'.
  assert.deepEqual(verdictCopy(tr('taproot_exposed')), verdictCopy(exposed));
  assert.equal(verdictCopy(tr('taproot_exposed')).lead, 'Not safe:');
  assert.equal(verdictCopy(tr('taproot_exposed', { state: undefined })).lead, 'Not safe:'); // from r.st alone
  assert.equal(verdictCopy(tr('taproot_exposed', { exposed: null, fail: 'busy' })).lead, 'Not safe:'); // format decides even if a lookup failed
  assert.ok(verdictSub(tr('taproot_exposed'), ctx).startsWith('Exposed since May 2023.'));
  // Without it: Taproot is plain 'hot' and exposed true, exactly as on main.
  assert.equal(verdictCopy(tr('hot')).lead, 'Not safe:');
  // The state never makes anything else exposed, and an explicit false still wins.
  assert.equal(verdictCopy(tr('cond', { exposed: null })).tone, 'na');
  assert.equal(verdictCopy(tr('taproot_exposed', { exposed: false })).tone, 'ok');
});

test('verdictSub: since and value for exposed, fixed lines for the rest', () => {
  assert.equal(verdictSub(exposed, ctx), 'Exposed since May 2023. $18,174 at risk on Q-day.');
  assert.equal(verdictSub(exposed, { ...ctx, since: { t: ctx.since.t, atLeast: true } }), 'Exposed since at least May 2023. $18,174 at risk on Q-day.');
  assert.equal(verdictSub(exposed, { ...ctx, since: 'loading' }), 'Working out since when… $18,174 at risk on Q-day.');
  assert.equal(verdictSub(exposed, { ...ctx, since: 'fail' }), '$18,174 at risk on Q-day.');
  assert.equal(verdictSub(exposed, { ...ctx, since: { atLeast: true } }), 'Exposed for years. $18,174 at risk on Q-day.');
  assert.equal(verdictSub({ ...exposed, bal: 0 }, { ...ctx, usd: 0 }), 'Exposed since May 2023. Empty now, but anything sent here is exposed.');
  assert.equal(verdictSub({ ...exposed, bal: null }, ctx), 'Exposed since May 2023. Balance unknown until the explorers answer.');
  assert.equal(verdictSub({ ...exposed, r: { type: 'Raw public key (P2PK)' } }, { ...ctx, since: null }), 'Exposed since it was mined. $18,174 at risk on Q-day.');
  assert.match(verdictSub(hidden, ctx), /^Hidden until the first spend\./);
  assert.match(verdictSub(pda, ctx), /authority keys/);
  assert.equal(verdictSub(contract, ctx), 'This is a smart contract. It has no private key to steal.');
});

test('verdictSub says so when only the address format decided', () => {
  assert.equal(verdictSub({ ...exposed, fail: 'busy', bal: null }, { ...ctx, since: null }), 'Balance unknown until the explorers answer. The live lookup failed, so this uses the address format alone.');
  assert.ok(!verdictSub(unknown, ctx).includes('address format alone'));
});

test('buildSummary leads with the verdict, shortens the address and ends with the link', () => {
  const link = `https://pqxposed.vercel.app/${shareHash('BTC', TAPROOT)}`;
  assert.equal(buildSummary(exposed, link, ctx), [
    "Not safe: this BTC address's public key is on chain.",
    'Address: bc1p5c…drcr (BTC)',
    'Exposed since May 2023. $18,174 at risk on Q-day.',
    `Check any address: ${link}`,
  ].join('\n'));
  const s = buildSummary(hidden, 'https://pqxposed.vercel.app/#btc:x', ctx).split('\n');
  assert.equal(s[0], "Safe for now: this BTC address's public key is still hidden.");
  assert.equal(s[1], 'Address: bc1q58…6uug (BTC)'.replace('bc1q58…6uug', shortAddr(BTC_P2WPKH)));
  assert.ok(s.at(-1).startsWith('Check any address: https://'));
  assert.ok(!buildSummary(exposed, 'https://x/#btc:y', ctx).includes(TAPROOT), 'full address appears only inside the link');
});

test('no em dashes in any generated copy', () => {
  const all = [exposed, hidden, pda, contract, unknown].flatMap(r => [JSON.stringify(verdictCopy(r)), verdictSub(r, ctx), buildSummary(r, 'https://x/#a', ctx)]);
  for (const t of all) assert.ok(!/\u2014|\u2013/.test(t), t);
});

test('analytics.js strips the fragment from every Vercel event', () => {
  const win = {};
  vm.runInNewContext(readFileSync(new URL('../analytics.js', import.meta.url), 'utf8'), { window: win });
  const [[name, fn]] = win.vaq.map(a => [...a]);
  assert.equal(name, 'beforeSend');
  assert.equal(fn({ type: 'pageview', url: `https://pqxposed.vercel.app/${shareHash('BTC', TAPROOT)}`, payload: {} }).url, 'https://pqxposed.vercel.app/');
  assert.equal(fn({ type: 'pageview', url: 'https://pqxposed.vercel.app/' }).url, 'https://pqxposed.vercel.app/');
  assert.equal(fn(null), null);
});
