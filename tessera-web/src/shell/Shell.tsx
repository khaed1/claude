import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { formatRoute, navigate, type Route } from '../ui';
import { Icon, LogoMark } from '../components/kit';

/** Which RPC endpoint the hub reads through, and a way to try the next one. */
export interface RpcChoice {
  readonly url: string;
  readonly index: number;
  readonly count: number;
  next(): void;
}

const RpcContext = createContext<RpcChoice | null>(null);
export const RpcProvider = RpcContext.Provider;

export function useRpc(): RpcChoice {
  return useContext(RpcContext) ?? { url: '', index: 0, count: 1, next: () => undefined };
}

export const REGISTRY_EXPLORER_URL = 'https://sepolia.etherscan.io/address/0x733e096be00cd6c20ef0ee06258f4bf48ff3324b';
export const SOURCE_URL = 'https://github.com/khaed1/claude/tree/main/tessera-web';

type Section = 'models' | 'datasets' | 'storage' | 'docs' | null;

const NAV: { section: Exclude<Section, null>; label: string; href: string }[] = [
  { section: 'models', label: 'Models', href: '#/models' },
  { section: 'datasets', label: 'Datasets', href: '#/datasets' },
  { section: 'storage', label: 'Storage', href: '#/storage' },
  { section: 'docs', label: 'Docs', href: '#/docs' },
];

function sectionOf(route: Route): Section {
  switch (route.kind) {
    case 'models':
    case 'model':
    case 'commit':
      return 'models';
    case 'datasets':
    case 'storage':
    case 'docs':
      return route.kind;
    default:
      return null;
  }
}

/** True when a key press is typing into a field, so shortcuts must stay out of the way. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function SearchField({ route, id }: { route: Route; id: string }) {
  const input = useRef<HTMLInputElement>(null);
  const current = route.kind === 'models' ? route.query.q ?? '' : '';
  const [value, setValue] = useState(current);
  useEffect(() => setValue(current), [current]);

  // "/" focuses the search from anywhere on the page, as on most hubs.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const q = value.trim();
    const query = route.kind === 'models' ? { ...route.query, q: q || undefined } : (q ? { q } : {});
    navigate({ kind: 'models', query });
  }

  return (
    <form className="c-search" role="search" aria-label="Search models" onSubmit={submit}>
      <label className="t-search">
        <Icon name="search" />
        <input ref={input} id={id} type="search" name="q" value={value} onChange={event => setValue(event.target.value)}
          placeholder="Search models by name" aria-label="Search models by name" aria-keyshortcuts="/"
          autoComplete="off" spellCheck={false} enterKeyHint="search" />
        <kbd aria-hidden="true">/</kbd>
      </label>
    </form>
  );
}

export function Header({ route }: { route: Route }) {
  const section = sectionOf(route);
  const searchId = useId();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Close the phone menu whenever the page changes.
  const hash = formatRoute(route);
  useEffect(() => setOpen(false), [hash]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const links = NAV.map(item => (
    <a key={item.section} href={item.href} aria-current={section === item.section ? 'page' : undefined}>{item.label}</a>
  ));

  return (
    <header className="c-top">
      <div className="c-wrap">
        <a className="c-brand" href="#/" aria-label="Tessera home"><LogoMark />tessera</a>
        <SearchField route={route} id={searchId} />
        <nav className="c-nav" aria-label="Main">{links}</nav>
        <div className="c-top-end">
          <span className="c-net" title="The registry runs on Ethereum's Sepolia test network"><i aria-hidden="true" />Sepolia testnet</span>
          <a className="t-btn t-btn--secondary t-btn--sm c-publish" href="#/publish"
            aria-current={route.kind === 'publish' ? 'page' : undefined}>Publish</a>
          <button ref={menuButton} className="t-btn t-btn--ghost t-btn--sm c-menu-btn" type="button"
            aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(value => !value)}>
            <Icon name={open ? 'close' : 'menu'} />
            <span className="c-sr">{open ? 'Close menu' : 'Menu'}</span>
          </button>
        </div>
      </div>
      <div id={menuId} className="c-menu" hidden={!open}>
        <nav aria-label="Main (menu)">{links}</nav>
        <p className="c-menu-net"><span className="c-net"><i aria-hidden="true" />Sepolia testnet</span> No account needed</p>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="c-foot">
      <div className="c-wrap">
        <div className="c-foot-brand">
          <a className="c-brand" href="#/" aria-label="Tessera home"><LogoMark />tessera</a>
          <p>Open models, held by everyone.</p>
        </div>
        <div><h2 className="c-foot-h">Explore</h2><ul>
          <li><a href="#/models">Models</a></li>
          <li><a href="#/datasets">Datasets</a></li>
          <li><a href="#/storage">Storage</a></li>
        </ul></div>
        <div><h2 className="c-foot-h">Build</h2><ul>
          <li><a href="#/docs">Docs</a></li>
          <li><a href="#/docs?section=cli">CLI</a></li>
          <li><a href="#/publish">Publish a model</a></li>
        </ul></div>
        <div><h2 className="c-foot-h">Trust</h2><ul>
          <li><a href="#/docs?section=check">How checking works</a></li>
          <li><a href="#/staking">Security bonds</a></li>
          <li><a href={REGISTRY_EXPLORER_URL} rel="noreferrer noopener" target="_blank">Registry contract</a></li>
        </ul></div>
        <div className="c-fine">
          <span>Registry on Sepolia testnet</span>
          <a href={SOURCE_URL} rel="noreferrer noopener" target="_blank">Source on GitHub</a>
          <span>No cookies, no tracking</span>
        </div>
      </div>
    </footer>
  );
}
