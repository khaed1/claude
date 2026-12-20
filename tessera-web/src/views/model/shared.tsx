/**
 * Small pieces shared by the model page tabs: copy buttons, proof rows, the
 * registry record row and the per-file availability strip.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { Hex } from 'viem';
import { useLoad, type Commit } from '../../data';
import type { ManifestBuild, ManifestShard } from '../../manifest';
import { NETWORKS, type Network } from '../../ui';
import { Icon } from '../../components/kit';
import { NETWORK_LABELS } from '../../model/present';
import { shortHex } from '../../model/details';

export const EXPLORER = 'https://sepolia.etherscan.io';

/** Icon-only copy button with a live status for screen readers. */
export function CopyIcon({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('unavailable');
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <button className="md-icon-btn" type="button" aria-label={`Copy ${label}`} title={state === 'failed' ? value : `Copy ${label}`}
        onClick={() => { void copy(); }}>
        <Icon name={state === 'copied' ? 'check' : 'copy'} size={16} />
      </button>
      <span className="c-sr" role="status" aria-live="polite">
        {state === 'copied' ? `${label} copied.` : state === 'failed' ? `Copy is blocked here. The ${label} is ${value}` : ''}
      </span>
    </>
  );
}

/** One proof line: label, shortened value (full value on hover and in the copy), copy or link. */
export function ProofRow({ label, value, display, href, copy = true }: {
  label: string;
  value: string;
  display?: ReactNode;
  href?: string | null;
  copy?: boolean;
}) {
  return (
    <dl className="t-proof md-proof">
      <dt>{label}</dt>
      <dd><code title={value}>{display ?? shortHex(value, 10, 6)}</code></dd>
      <dd className="md-proof-act">
        {href ? (
          <a className="md-icon-btn" href={href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label.toLowerCase()} on the block explorer (opens in a new tab)`}>
            <Icon name="external" size={16} />
          </a>
        ) : copy ? <CopyIcon value={value} label={label.toLowerCase()} /> : null}
      </dd>
    </dl>
  );
}

/** "Sepolia · block 12,369,259" with a link to the transaction, read when first shown. */
export function RegistryRecordRow({ commit }: { commit: Commit }) {
  const state = useLoad(hub => hub.record({ repoId: commit.repoId as Hex, commitHash: commit.commitHash as Hex, timestamp: commit.timestamp }),
    [commit.commitHash]);
  if (state.status === 'success') {
    const { blockNumber, transactionHash } = state.data;
    return (
      <ProofRow label="Registry record" value={transactionHash}
        display={<>Sepolia · block {Number(blockNumber).toLocaleString('en-US')}</>}
        href={`${EXPLORER}/tx/${transactionHash}`} />
    );
  }
  return (
    <dl className="t-proof md-proof">
      <dt>Registry record</dt>
      <dd>
        {state.status === 'loading'
          ? <span className="md-muted" role="status">Looking up the block…</span>
          : <span className="md-muted">Recorded {new Date(Number(commit.timestamp) * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC</span>}
      </dd>
      <dd className="md-proof-act">
        {state.status === 'error' && (
          <a className="md-icon-btn" href={`${EXPLORER}/address/${commit.author}`} target="_blank" rel="noopener noreferrer"
            aria-label="Open the publisher on the block explorer (opens in a new tab)"><Icon name="external" size={16} /></a>
        )}
      </dd>
    </dl>
  );
}

/** Which of the five networks hold one file. A build's info hash counts for each of its files. */
export function fileNetworks(build: Pick<ManifestBuild, 'bittorrent'>, shard: ManifestShard): Set<Network> {
  const found = new Set<Network>();
  if (build.bittorrent?.infoHash || build.bittorrent?.infoHashV2) found.add('bittorrent');
  for (const source of shard.sources) {
    if (source.type.startsWith('bittorrent')) found.add('bittorrent');
    else if ((NETWORKS as readonly string[]).includes(source.type)) found.add(source.type as Network);
  }
  return found;
}

/** Small five-square strip with "k of 5". */
export function MiniStrip({ networks }: { networks: ReadonlySet<Network> }) {
  const names = NETWORKS.filter(network => networks.has(network)).map(network => NETWORK_LABELS[network]);
  return (
    <span className="md-copies">
      <span className="t-avail" role="img" aria-label={names.length ? `Copies on ${names.join(', ')}` : 'No copies listed'}>
        {NETWORKS.map(network => <i key={network} className={networks.has(network) ? undefined : 'off'} />)}
      </span>
      <span aria-hidden="true">{networks.size} of {NETWORKS.length}</span>
    </span>
  );
}

/** A button that shows and hides a region (Show proof). */
export function Disclosure({ label, children, id, className = '' }: { label: string; children: ReactNode; id: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button className="md-disclose" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        {label}<Icon name="chevronDown" size={16} className={open ? 'md-flip' : undefined} />
      </button>
      <div id={id} hidden={!open}>{open && children}</div>
    </div>
  );
}
