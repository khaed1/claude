/**
 * Small Tessera components shared by every page: the logo, icons, the tile
 * avatar, the availability strip and the copyable command line. They use the
 * design-system classes from src/styles/tessera.css (t-*, c-*).
 */
import { useEffect, useRef, useState, type ReactNode, type SVGProps } from 'react';
import { NETWORKS, type Network } from '../ui';
import { NETWORK_LABELS, avatarTiles, splitSlug } from '../model/present';

/** The mark: five lapis tiles and one vermilion tile. Colours follow the theme. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg className="c-mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="8" height="8" rx="1.6" />
      <rect x="12" y="1" width="8" height="8" rx="1.6" />
      <rect x="23" y="1" width="8" height="8" rx="1.6" />
      <rect x="12" y="12" width="8" height="8" rx="1.6" />
      <rect x="12" y="23" width="8" height="8" rx="1.6" />
      <rect className="w" x="23" y="23" width="8" height="8" rx="1.6" />
    </svg>
  );
}

const PATHS: Record<string, ReactNode> = {
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  menu: <><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></>,
  close: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
  check: <path d="M20 6 9 17l-5-5" />,
  info: <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></>,
  alert: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
  offline: <><path d="M12 20h.01" /><path d="M8.5 16.43a5 5 0 0 1 7 0" /><path d="M2 8.82a15 15 0 0 1 4.17-2.65" /><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" /><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" /><path d="M5 13a10 10 0 0 1 5.24-2.76" /><path d="m2 2 20 20" /></>,
  branch: <><circle cx="12" cy="18" r="3" /><circle cx="6" cy="6" r="3" /><circle cx="18" cy="6" r="3" /><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9" /><path d="M12 12v3" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  arrowRight: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  filter: <><path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" /><path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" /></>,
  terminal: <><path d="m4 17 6-6-6-6" /><path d="M12 19h8" /></>,
  database: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M3 5v14a9 3 0 0 0 18 0V5" /><path d="M3 12a9 3 0 0 0 18 0" /></>,
  wallet: <><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" /><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>,
  copy: <><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></>,
  external: <><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></>,
  file: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></>,
  cube: <><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></>,
  folder: <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />,
  xCircle: <><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></>,
  shield: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  history: <><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></>,
  pause: <><rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" /></>,
};

export type IconName = keyof typeof PATHS;

/** Lucide-style stroke icon, decorative unless given a label. */
export function Icon({ name, size = 18, label, ...rest }: { name: IconName; size?: number; label?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} {...rest}>
      {PATHS[name]}
    </svg>
  );
}

/** The publisher's 3x3 tile avatar, from the owner address. Decorative. */
export function TileAvatar({ owner, small = false }: { owner: string; small?: boolean }) {
  return (
    <span className={`t-avatar${small ? ' t-avatar--sm' : ''}`} aria-hidden="true">
      {avatarTiles(owner).map((tile, i) => <i key={i} className={tile === 'on' ? undefined : tile === 'warm' ? 'w' : 'o'} />)}
    </span>
  );
}

/** "Copies on 3 of 5 networks", with the strip in BitTorrent, Filecoin, Arweave, IPFS, HTTPS order. */
export function availabilityText(networks: ReadonlySet<Network>): string {
  return `Copies on ${networks.size} of ${NETWORKS.length} networks`;
}

export function AvailStrip({ networks, large = false, live }: {
  networks: ReadonlySet<Network>;
  large?: boolean;
  live?: Network;
}) {
  const names = NETWORKS.filter(network => networks.has(network)).map(network => NETWORK_LABELS[network]);
  return (
    <span className={`t-avail${large ? ' t-avail--lg' : ''}`} role="img"
      aria-label={names.length ? `Copies on ${names.join(', ')}` : 'No copies listed'}>
      {NETWORKS.map(network => (
        <i key={network} title={NETWORK_LABELS[network]}
          className={!networks.has(network) ? 'off' : network === live ? 'live' : undefined} />
      ))}
    </span>
  );
}

/** A shell command with a Copy button. Falls back to selecting the text. */
export function Command({ command, label }: { command: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const code = useRef<HTMLElement>(null);
  useEffect(() => setState('idle'), [command]);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('unavailable');
      await navigator.clipboard.writeText(command);
      setState('copied');
    } catch {
      setState('manual');
      const node = code.current;
      const selection = window.getSelection();
      if (node && selection) {
        const range = document.createRange();
        range.selectNodeContents(node);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }

  return (
    <div className="t-cmd">
      <span className="p" aria-hidden="true">$</span>
      <code ref={code}>{command}</code>
      <button className="t-btn t-btn--secondary t-btn--sm" type="button" onClick={() => { void copy(); }}
        aria-label={`Copy ${label ?? 'command'}`}>
        {state === 'copied' ? 'Copied' : 'Copy'}
      </button>
      <span className="c-sr" role="status" aria-live="polite">
        {state === 'copied' ? 'Copied to the clipboard.' : state === 'manual' ? 'Copy is blocked here. The command is selected; press Ctrl+C or Cmd+C.' : ''}
      </span>
    </div>
  );
}

/** A loading row in the shape of a model row. */
export function SkeletonRow() {
  return (
    <div className="t-row" aria-hidden="true">
      <span className="t-skel" style={{ width: 40, height: 40, borderRadius: 'var(--radius-md)' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
        <span className="t-skel" style={{ display: 'block', width: '46%', height: 14 }} />
        <span className="t-skel" style={{ display: 'block', width: '78%', height: 12 }} />
      </div>
      <span className="t-skel" style={{ display: 'block', width: 64, height: 12 }} />
    </div>
  );
}

/**
 * `publisher/` in ink-2, the name in bold, as the brand book sets names.
 * Long names may break after a slash, not in the middle of a word.
 */
export function SlugName({ slug }: { slug: string }) {
  const { namespace, name } = splitSlug(slug);
  const parts = namespace.split('/').filter(Boolean);
  return (
    <>
      {parts.length > 0 && <span>{parts.map((part, i) => <span key={i}>{part}/<wbr /></span>)}</span>}
      {name}
    </>
  );
}
