// Edge-cached prices. No user data in or out, so the CDN shares one copy for 60 seconds.
import { fetchPrices } from '../api.js';
import { json } from './_util.js';
export const config = { runtime: 'edge' };
export default async function handler() {
  try {
    return json(await fetchPrices(), 200, 'public, s-maxage=60, stale-while-revalidate=300');
  } catch {
    return json({ error: 'busy' }, 503);
  }
}
