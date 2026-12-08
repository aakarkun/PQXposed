// Shared helpers for the relay. Privacy rules for everything under /api:
// - no cookies, no logging (no console.* calls), nothing written anywhere
// - address-bearing responses are never cached (no-store); only public data is cached
export const json = (body, status = 200, cache = 'no-store') => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': cache, 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' },
});
export async function upstream(url, init = {}, ms = 10000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal, headers: { 'content-type': 'application/json', ...(init.headers || {}) } }); }
  finally { clearTimeout(t); }
}
