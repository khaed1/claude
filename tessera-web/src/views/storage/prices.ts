/**
 * Storage prices, from imd/tessera-mechanics/README.md section 4 (Dec 2026).
 * These are the networks' own market prices, not Tessera fees. Update them here
 * only; Home, Storage and Docs read this file.
 */
export const PRICES = {
  filecoin: {
    short: '~2.5 USDFC / TiB',
    long: 'About 2.5 USDFC per TiB per month for each copy',
    note: 'About $5 per TiB a month with two copies. Early pricing, may go up.',
  },
  arweave: {
    short: '~$25–40 / GB',
    long: 'About $25–40 per GB, paid once',
    note: 'Only suits small files and manifests.',
  },
  ipfs: {
    long: 'About $0.02–0.07 per GB per month with a pinning service',
    note: 'Use at least two pinning services.',
  },
  asOf: 'December 2026',
} as const;
