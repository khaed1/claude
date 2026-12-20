import type { ReactNode } from 'react';
import { Icon } from '../../components/kit';
import { NETWORK_LABELS } from '../../model/present';
import { NETWORKS, type Network } from '../../ui';
import { PRICES } from './prices';
import './storage.css';

const LASTS: Record<Network, string> = {
  bittorrent: 'while seeded',
  filecoin: 'while paid',
  arweave: 'permanent',
  ipfs: 'while pinned',
  https: 'while it runs',
};

function Tiles({ count, live }: { count: number; live?: number }) {
  return <>{Array.from({ length: count }, (_, i) => <i key={i} className={`s-t${i === live ? ' live' : ''}`} />)}</>;
}

function Strip({ on }: { on: Network[] }) {
  return (
    <span className="t-avail" aria-hidden="true">
      {NETWORKS.map(network => <i key={network} className={on.includes(network) ? undefined : 'off'} />)}
    </span>
  );
}

function Figure() {
  return (
    <figure className="s-figure">
      <div className="t-panel s-fig-panel">
        <div className="s-fig-top">
          <div className="s-fig-title">An example model <span>· Version 2 · 16.4 GB</span></div>
          <span className="s-fig-meta">12 pieces, 1.4 GB each</span>
        </div>
        <div className="s-piece" aria-hidden="true"><Tiles count={12} /></div>
        <p className="s-fig-note">Each piece gets a fingerprint. A copy of every piece goes to each network.</p>
        <svg className="s-conn" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M300 0v14M60 14h480M60 14v26M180 14v26M300 14v26M420 14v26M540 14v26" fill="none" stroke="currentColor" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="s-nets">
          {NETWORKS.map(network => (
            <div className="s-net" key={network}>
              <div><div className="label">{NETWORK_LABELS[network]}</div><div className="s-net-sub">{LASTS[network]}</div></div>
              <div className="s-grid" aria-hidden="true"><Tiles count={12} live={network === 'bittorrent' ? 6 : undefined} /></div>
            </div>
          ))}
        </div>
        <div className="s-fig-foot">
          <span><Icon name="check" size={16} />The registry holds all 12 fingerprints, so every copy can be checked</span>
          <span><i className="s-t live s-t-sm" aria-hidden="true" />Piece 7 arriving from BitTorrent</span>
        </div>
      </div>
      <figcaption>An illustration, not a live model. Your download takes pieces from whichever copy answers and checks each one.</figcaption>
    </figure>
  );
}

interface NetworkRow { network: string; how: string; cost: string; lasts: string; pays: string; speed: string; best: string }

const TABLE: NetworkRow[] = [
  { network: 'BitTorrent', how: 'People who have the model share pieces directly with people who want it.', cost: 'Free', lasts: 'While someone seeds it', pays: 'Nobody; seeders give bandwidth', speed: 'Fast for popular models, slow for rare ones', best: 'Popular models, big downloads (with the CLI)' },
  { network: 'IPFS', how: 'Files are found by their fingerprint, from any node that has pinned them.', cost: `Free on your own node. ${PRICES.ipfs.long}`, lasts: 'While someone pins it', pays: 'Whoever pins it', speed: 'Quick first byte through a gateway, varies peer to peer', best: 'Browser downloads, small files' },
  { network: 'Filecoin', how: 'Storage providers are paid to keep the files and post a proof on chain every day that they still have them.', cost: `${PRICES.filecoin.long}. ${PRICES.filecoin.note}`, lasts: 'While the storage is paid', pays: 'The publisher or a sponsor', speed: 'Slow first byte (minutes), steady after', best: 'A paid copy of every version' },
  { network: 'Arweave', how: 'You pay once into an endowment that funds storage for the long term.', cost: `${PRICES.arweave.long}. ${PRICES.arweave.note}`, lasts: 'Permanent', pays: 'The publisher or a sponsor, one time', speed: 'Good for small files, slower for many GB', best: 'Model cards, manifests, small models' },
  { network: 'HTTPS mirror', how: 'An ordinary web server keeps a copy. Anyone can run one and list it.', cost: 'Free to download', lasts: 'While the mirror runs', pays: "The mirror's operator", speed: 'Fastest first byte, depends on the server', best: 'Quick downloads, corporate networks' },
];

interface Plan { name: string; price: string; unit?: string; lede: string; points: string[]; on: Network[]; onText: string; lasts: string; action: ReactNode; tag?: string }

const PLANS: Plan[] = [
  {
    name: 'Community', price: 'Free', lede: "Shared from people's own machines. Every model starts here.",
    points: ['Seeded over BitTorrent and IPFS', 'Every download keeps seeding; storage providers act as web seeds', 'Anyone can add a seed with an ordinary BitTorrent client'],
    on: ['bittorrent', 'ipfs'], onText: 'BitTorrent and IPFS', lasts: 'Lasts while someone seeds it',
    action: <a className="t-btn t-btn--secondary" href="#/models">Find a model to seed</a>,
  },
  {
    name: 'Keeper', price: PRICES.filecoin.short.replace(' / TiB', ''), unit: 'per TiB a month, per copy', tag: 'Later release',
    lede: 'A paid copy that stays put, with proof that it is still there.',
    points: ['Paid storage with daily on-chain proofs', 'Two copies with different storage providers', 'Includes everything in Community'],
    on: ['bittorrent', 'filecoin', 'ipfs'], onText: 'Adds Filecoin', lasts: 'Lasts while the storage is paid',
    action: <span className="s-later">Opens in a later release</span>,
  },
  {
    name: 'Archive', price: PRICES.arweave.short.replace(' / GB', ''), unit: 'per GB, once', tag: 'Later release',
    lede: 'A permanent copy of the versions that matter most.',
    points: ['Arweave copy of the versions you pick', 'One payment, nothing to renew', 'Best for small files and model cards'],
    on: ['arweave'], onText: 'Arweave', lasts: 'Lasts permanently',
    action: <span className="s-later">Opens in a later release</span>,
  },
  {
    name: 'Sponsor a model', price: 'Any amount', tag: 'Later release',
    lede: "Pay to keep someone else's model alive. You don't need to be the publisher.",
    points: ["Money goes into the model's own storage fund", 'Nobody can take it back out: it only pays for storage', "The model page shows how long it's paid for"],
    on: ['filecoin'], onText: 'Funds Filecoin storage', lasts: 'Lasts as long as the fund covers',
    action: <span className="s-later">Opens in a later release</span>,
  },
];

const FAQ: [string, string][] = [
  ['Do I need crypto to download?', 'No. Downloading is free and needs no wallet, no account and no API key. Use the browser, the command-line tool or a plain BitTorrent client. A wallet is only needed to publish or to pay for storage.'],
  ['Who can delete a model?', "Nobody, fully. The registry record can't be removed, and copies live on networks no single party controls. A publisher can stop paying for their own copies, but anyone who seeds, pins or archived a model keeps their copy."],
  ['What does it cost to publish?', 'Recording a version in the registry costs a small network fee, paid from your wallet. Storage is separate: free if you rely on community seeding, or the network prices above for paid copies. On the testnet the fee is paid with free test ETH.'],
  ['What if a model is illegal?', "Copies sit on networks we don't control, so we can't erase them, and we won't pretend otherwise. This site can hide a listing under its published content policy, and other sites that read the same registry make their own choices."],
  ['Is this mainnet?', 'Not yet. The registry runs on the Sepolia testnet while it is tested. Files are real and downloads work, but registry records may be reset before the move to mainnet. The date will be announced in advance.'],
];

/** Storage (`#/storage`): how copies are kept, compared and paid for. */
export default function StorageView() {
  return (
    <div className="s-page">
      <section className="c-wrap s-hero">
        <div className="s-hero-copy">
          <h1 className="display s-title">Storage that outlives any one company</h1>
          <p className="s-lede">A model is split into pieces, and each piece gets a fingerprint. Copies of the pieces go to several storage networks run by different people. The public registry records the fingerprints, so any copy, from anywhere, can be checked before you use it.</p>
          <div className="s-hero-actions">
            <button className="t-btn t-btn--secondary t-btn--lg" type="button"
              onClick={() => document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth' })}>See ways to keep a model alive</button>
            <button className="s-link" type="button"
              onClick={() => document.getElementById('compare')?.scrollIntoView({ behavior: 'smooth' })}>Compare the networks</button>
          </div>
        </div>
        <Figure />
      </section>

      <section className="c-wrap s-sec" id="compare" aria-labelledby="compare-title">
        <div className="s-head">
          <h2 className="display-sm" id="compare-title">Compare the networks</h2>
          <p>Each network keeps files alive in a different way. None is perfect alone, which is why a model is copied to several. Prices are each network's own, as of {PRICES.asOf}; they move with the market.</p>
        </div>
        <div className="c-scroll" tabIndex={0} role="region" aria-label="Network comparison table">
          <table className="c-table s-table">
            <thead><tr>
              <th scope="col" style={{ width: '11%' }}>Network</th><th scope="col" style={{ width: '22%' }}>How it works</th>
              <th scope="col" style={{ width: '16%' }}>Cost</th><th scope="col" style={{ width: '13%' }}>How long it lasts</th>
              <th scope="col" style={{ width: '13%' }}>Who pays</th><th scope="col" style={{ width: '12%' }}>Speed</th>
              <th scope="col" style={{ width: '13%' }}>Best for</th>
            </tr></thead>
            <tbody>
              {TABLE.map(row => (
                <tr key={row.network}>
                  <th scope="row">{row.network}</th><td className="s-dim">{row.how}</td><td>{row.cost}</td><td>{row.lasts}</td>
                  <td className="s-dim">{row.pays}</td><td className="s-dim">{row.speed}</td><td className="s-dim">{row.best}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="s-foot-note">Whichever network a piece comes from, it is checked against the fingerprint in the registry. A copy can be slow or missing; it can't be silently changed.</p>
      </section>

      <section className="c-wrap s-sec" id="plans" aria-labelledby="plans-title">
        <div className="s-head">
          <h2 className="display-sm" id="plans-title">Ways to keep a model alive</h2>
          <p>Free copies last as long as people share them. Paid copies last whether or not anyone is looking. Most models do well with both.</p>
        </div>
        <div className="s-plans">
          {PLANS.map(plan => (
            <div className="s-plan" key={plan.name}>
              <div>
                <div className="s-plan-name"><h3 className="h3">{plan.name}</h3>{plan.tag && <span className="t-chip">{plan.tag}</span>}</div>
                <div className="s-price">{plan.price} {plan.unit && <span>{plan.unit}</span>}</div>
              </div>
              <p className="s-plan-lede">{plan.lede}</p>
              <ul className="s-ul">{plan.points.map(point => <li key={point}><Icon name="check" size={16} />{point}</li>)}</ul>
              <div className="s-plan-foot">
                <div className="s-plan-on"><Strip on={plan.on} />{plan.onText}</div>
                <div className="s-plan-lasts">{plan.lasts}</div>
                {plan.action}
              </div>
            </div>
          ))}
        </div>
        <p className="s-pay"><Icon name="wallet" size={18} />Paid plans will take USDFC or ETH from any wallet. No account, no card, no ID.</p>
      </section>

      <section className="c-wrap s-sec">
        <div className="s-two">
          <div className="s-two-copy">
            <h2 className="display-sm">What happens if a copy disappears</h2>
            <p>Filecoin storage providers post a proof on chain every day that they still hold the pieces. Anyone can read those proofs, so a missing copy is visible to everyone, not just to us.</p>
            <p className="s-small">Downloads keep working the whole time: the other copies carry the load. Automatic repair comes with the Keeper plan.</p>
          </div>
          <div className="s-two-panel">
            <div className="t-panel">
              <div className="s-fig-top">
                <div className="s-fig-title">An example model <span>· Version 3</span></div>
                <span className="s-fig-meta">Keeper plan · illustration</span>
              </div>
              <ol className="s-tl">
                <li><div className="s-tl-when">Day 1</div><div className="s-tl-what">Daily proofs posted</div><div className="s-tl-detail"><Strip on={['bittorrent', 'filecoin', 'arweave', 'ipfs', 'https']} />All 5 copies answer with matching pieces.</div></li>
                <li><div className="s-tl-when">Day 2</div><div className="s-tl-what">Filecoin proof missed <span className="t-badge t-badge--caution"><Icon name="alert" size={14} />Missing</span></div><div className="s-tl-detail"><Strip on={['bittorrent', 'arweave', 'ipfs', 'https']} />The storage provider did not post its proof. Copies on 4 of 5 networks.</div></li>
                <li><div className="s-tl-when">Day 2</div><div className="s-tl-what">Repair starts</div><div className="s-tl-detail">The Keeper plan pays a different provider. Nothing is needed from the publisher.</div></li>
                <li><div className="s-tl-when">Day 3</div><div className="s-tl-what">New Filecoin copy made</div><div className="s-tl-detail">Filled from a copy that still works. Every piece is checked against the registry on the way in.</div></li>
                <li><div className="s-tl-when">Day 3</div><div className="s-tl-what">Back to full health <span className="t-badge t-badge--verified"><Icon name="check" size={14} />Repaired</span></div><div className="s-tl-detail"><Strip on={['bittorrent', 'filecoin', 'arweave', 'ipfs', 'https']} />Copies on 5 of 5 networks.</div></li>
              </ol>
            </div>
            <p className="s-foot-note">Without a Keeper plan the missing proof is still public and the model page shows the missing copy, but no new copy is paid for.</p>
          </div>
        </div>
      </section>

      <section className="c-wrap s-sec">
        <div className="s-two">
          <div className="s-two-copy s-faq-head">
            <h2 className="display-sm">Questions</h2>
            <p>Straight answers, including the uncomfortable ones. More in the <a href="#/docs">docs</a>.</p>
          </div>
          <div className="s-faq">
            {FAQ.map(([question, answer], i) => (
              <details key={question} open={i === 0}>
                <summary>{question}<Icon name="chevronDown" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
