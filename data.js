// Snapshot data and sources. Live data replaces the snapshot where an API answers.
export const SNAPSHOT_PRICES = { BTC: 43271, ETH: 1374, SOL: 56.27, asOf: 'Dec 5, 2026' };

export const STATS = {
  btcExposedP11: 6.9e6,      // Project Eleven, "exposed under certain conditions"
  btcExposedGlassnode: 6.04e6, // Glassnode, key visible at rest (30.2% of supply)
  btcP2PK: 1.7e6,            // incl. Satoshi
  satoshi: 1.1e6,
  coinshares: 10230,         // CoinShares: realistic near-term risk
  biggestKeyBroken: 15,      // bits, Project Eleven Q-Day Prize, Apr 2026
};

// Well-known wallets. Exposure is decided live from chain data, not from this list.
export const WHALES = [
  { name: 'Binance cold wallet', chain: 'BTC', addr: '34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo' },
  { name: 'Bitfinex cold wallet', chain: 'BTC', addr: 'bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97' },
  { name: 'Robinhood', chain: 'BTC', addr: 'bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v2' },
  { name: 'Dormant 2011-era whale', chain: 'BTC', addr: '1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF' },
  { name: 'Binance 7', chain: 'ETH', addr: '0xBE0eB53F46cd790Cd13851d5EFf43D12404d33E8' },
  { name: 'Robinhood', chain: 'ETH', addr: '0x40B38765696e3d5d8d9d834D8AaD4bB6e418E489' },
  { name: 'vitalik.eth', chain: 'ETH', addr: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
  { name: 'Beacon deposit contract', chain: 'ETH', addr: '0x00000000219ab540356cBB839Cbe05303d7705Fa' },
  { name: 'Binance hot wallet', chain: 'SOL', addr: '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9' },
  { name: 'Binance 2', chain: 'SOL', addr: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM' },
];

export const QDAY_MARKS = [
  { y: 2030, t: 'Project Eleven: Q-day could come as early as 2030' },
  { y: 2032, t: 'Justin Drake: 10%+ odds of a secp256k1 break by 2032' },
  { y: 2033, t: 'Project Eleven: "more likely than not" by 2033' },
];

export const SOURCES = [
  ['Glassnode: Measuring Bitcoin\'s quantum-exposed supply', 'https://research.glassnode.com/measuring-bitcoins-quantum-exposed-supply/'],
  ['Project Eleven: Q-day as early as 2030', 'https://www.theblock.co/news/ecosystems/2026-05-06-project-eleven-warns-quantum-moment-all-at-once-q-day-early-2030-400274'],
  ['Google quantum paper and the 2032 odds', 'https://decrypt.co/362856/google-quantum-paper-boosts-odds-of-bitcoin-q-day-by-2032-researchers-warn'],
  ['BIP-361: freezing quantum-vulnerable coins', 'https://cointelegraph.com/news/bitcoin-devs-and-researchers-propose-freezing-quantum-vulnerable-coins-bip-361'],
  ['BIP-360 and CoinShares\' 10,230 BTC estimate', 'https://coin360.com/news/bitcoin-moves-toward-post-quantum-defense-with-bip-360-as-coin-shares-says-only-10-230-btc-face-near-term-risk'],
  ['Q-Day Prize: 15-bit ECC key broken', 'https://www.coindesk.com/tech/2026/04/24/researcher-wins-1-bitcoin-bounty-for-largest-quantum-attack-on-underlying-tech'],
  ['Solana quantum readiness', 'https://solana.com/news/quantum-readiness'],
  ['Ethereum roadmap: quantum resistance', 'https://www.theblock.co/news/ecosystems/2026-08-10-vitalik-buterin-privacy-quantum-r%C3%A9sistance-front-and-center-ethereum-latest-roadmap-411298'],
  ['NIST post-quantum cryptography', 'https://csrc.nist.gov/projects/post-quantum-cryptography'],
];

export const PLAYBOOK = {
  BTC: [
    'Move coins to a brand-new P2WPKH address (starts with bc1q) that has never sent anything.',
    'Spend the whole balance at once and send change to another fresh address. Never reuse an address.',
    'Taproot (bc1p) is not safe for long-term storage: the address itself contains your public key.',
    'Watch BIP-360 (P2MR, a quantum-resistant output type). When it activates, move there.',
  ],
  ETH: [
    'Any account that has sent a transaction has shown its key. Holding in a fresh, never-used address keeps it hidden.',
    'Move long-term holdings to a new address and only send from it when you must, ideally emptying it in one go.',
    'Smart-contract wallets with swappable signers can adopt post-quantum signatures once the roadmap ships them.',
  ],
  SOL: [
    'Every normal Solana address is its public key, so you cannot hide it by not transacting.',
    'Store long-term SOL in a Winternitz vault: hash-based one-time signatures, with a new key after every withdrawal.',
    'Follow Anza and Firedancer work on Falcon signatures; it is a contingency plan with no dates yet.',
  ],
};
