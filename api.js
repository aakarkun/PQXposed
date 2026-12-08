// Live lookups. Every call goes straight from the visitor's browser to a free public API.
// No backend, no keys, no tracking.
export const SOURCES = {
  price: 'api.coingecko.com',
  BTC: 'mempool.space',
  ETH: 'ethereum-rpc.publicnode.com + eth.blockscout.com',
  SOL: 'solana-rpc.publicnode.com',
};
const SOL_RPC = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'];
const ETH_RPC = ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com', 'https://cloudflare-eth.com'];
const MEMPOOL = 'https://mempool.space/api';
const BLOCKSCOUT = 'https://eth.blockscout.com/api';

async function get(url, opts = {}, ms = 12000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: c.signal });
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
async function rpc(urls, method, params) {
  let last;
  for (const u of urls) {
    try {
      const j = await get(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      if (j.error) throw new Error(j.error.message || 'RPC error');
      return j.result;
    } catch (e) { last = e; }
  }
  throw last;
}

export async function prices() {
  const j = await get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true');
  return { BTC: j.bitcoin.usd, ETH: j.ethereum.usd, SOL: j.solana.usd, chg: { BTC: j.bitcoin.usd_24h_change, ETH: j.ethereum.usd_24h_change, SOL: j.solana.usd_24h_change } };
}

/* ---------- Bitcoin ---------- */
export async function btc(a) {
  const j = await get(`${MEMPOOL}/address/${a}`);
  const c = j.chain_stats, m = j.mempool_stats;
  const sats = c.funded_txo_sum - c.spent_txo_sum + m.funded_txo_sum - m.spent_txo_sum;
  return { bal: sats / 1e8, spent: c.spent_txo_count + m.spent_txo_count > 0, txs: c.tx_count, used: c.tx_count + m.tx_count > 0 };
}
// When did the key become public? Taproot: first funding. Hashed types: first spend.
// Pages back through history (25 txs a page, newest first), capped so busy wallets stay fast.
export async function btcExposedSince(a, keyInAddress, txCount, maxPages = 8) {
  let all = [], url = `${MEMPOOL}/address/${a}/txs/chain`;
  for (let p = 0; p < maxPages; p++) {
    const page = await get(url);
    all = all.concat(page);
    if (page.length < 25) break;
    url = `${MEMPOOL}/address/${a}/txs/chain/${page[page.length - 1].txid}`;
  }
  const complete = all.length >= txCount;
  const hits = all.filter(t => t.status && t.status.block_time && (keyInAddress || t.vin.some(v => v.prevout && v.prevout.scriptpubkey_address === a)));
  if (!hits.length) return complete ? null : { t: null, atLeast: true };
  return { t: Math.min(...hits.map(t => t.status.block_time)) * 1000, atLeast: !complete };
}

/* ---------- Ethereum ---------- */
export async function eth(a) {
  const [bal, nonce, code] = await Promise.all([
    rpc(ETH_RPC, 'eth_getBalance', [a, 'latest']),
    rpc(ETH_RPC, 'eth_getTransactionCount', [a, 'latest']),
    rpc(ETH_RPC, 'eth_getCode', [a, 'latest']),
  ]);
  return { bal: Number(BigInt(bal)) / 1e18, nonce: Number(BigInt(nonce)), contract: code && code !== '0x' };
}
export async function ethFirstSend(a) {
  const j = await get(`${BLOCKSCOUT}?module=account&action=txlist&address=${a}&sort=asc&page=1&offset=100`);
  const list = Array.isArray(j.result) ? j.result : [];
  const tx = list.find(t => (t.from || '').toLowerCase() === a.toLowerCase());
  return tx ? { t: Number(tx.timeStamp) * 1000, atLeast: false } : null;
}

/* ---------- Solana ---------- */
export async function sol(a) {
  const r = await rpc(SOL_RPC, 'getBalance', [a]);
  return { bal: r.value / 1e9 };
}
// Solana keys are public from birth; we date "birth" as the oldest signature we can reach.
export async function solFirstSeen(a, maxPages = 4) {
  // Some RPCs cap a page below the requested limit, so only an empty page proves we reached the start.
  let before, oldest = null, complete = false;
  for (let p = 0; p < maxPages; p++) {
    const sigs = await rpc(SOL_RPC, 'getSignaturesForAddress', [a, before ? { limit: 1000, before } : { limit: 1000 }]);
    if (!sigs.length) { complete = true; break; }
    const last = sigs[sigs.length - 1];
    if (last.blockTime) oldest = last.blockTime * 1000;
    before = last.signature;
  }
  return oldest ? { t: oldest, atLeast: !complete } : null;
}
