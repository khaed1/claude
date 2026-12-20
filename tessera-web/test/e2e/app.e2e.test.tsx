import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from '../../src/App';
import { sha256HexOfText } from '../../src/manifest';
import { openCache } from '../../src/storage';
import { buildFixtures, IDS, OWNERS, testSettings, type Fixtures } from './fixtures';
import '../patience';

let fx: Fixtures;
let sequence = 0;

beforeAll(async () => {
  fx = await buildFixtures();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

/** Each render gets its own IndexedDB database so cached results never leak between tests. */
async function renderAt(hash: string, options: { rpcFail?: boolean; gatewayFail?: boolean } = {}) {
  window.history.replaceState(null, '', `/preview/modelhub/index.html${hash}`);
  const cache = await openCache({ name: `e2e-${(sequence += 1)}` });
  render(
    <App
      transport={fx.rpc({ fail: options.rpcFail })}
      fetch={fx.gateway({ fail: options.gatewayFail })}
      cache={cache}
      settings={testSettings}
    />,
  );
}

const pageText = () => document.body.textContent ?? '';

describe('home (#/)', () => {
  it('shows the hero, a real model card and the recently published list', async () => {
    await renderAt('#/');
    expect(screen.getByRole('heading', { level: 1, name: 'Open models, held by everyone.' })).toBeTruthy();
    const featured = await screen.findByRole('article', { name: /Featured model/ });
    expect(within(featured).getByRole('link', { name: /alpha-/ })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Recently published' })).toBeTruthy();
    await waitFor(() => expect(document.querySelectorAll('a.h-mini').length).toBe(2));
    expect(document.querySelector('a.h-mini')?.getAttribute('href')).toMatch(/^#\/m\/alpha-/);
    expect(pageText()).toContain('pip install tessera-hub');
    expect(pageText()).not.toMatch(/pip install tessera(?!-hub)/);
    expect(pageText()).not.toContain('[PRICE]');
    expect(pageText()).not.toMatch(/pulls/);
  });

  it('shows the registry error with a way to try another RPC', async () => {
    await renderAt('#/', { rpcFail: true });
    expect(await screen.findByText(/Couldn't reach the registry/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try another RPC' })).toBeTruthy();
  });
});

describe('models list (#/models)', () => {
  it('lists every repository with its relation, version and copies', async () => {
    await renderAt('#/models');
    expect(screen.getByRole('heading', { level: 1, name: /Models/ })).toBeTruthy();
    const rows = await screen.findAllByRole('link', { name: /alpha-/ });
    const hrefs = rows.map(row => row.getAttribute('href'));
    expect(hrefs).toContain('#/m/alpha-base');
    expect(hrefs).toContain('#/m/alpha-finetune');
    expect(await screen.findByText('Fine-tune of alpha-base')).toBeTruthy();
    expect(pageText()).toContain('Version 2');
    await waitFor(() => expect(pageText()).toMatch(/\d network/));
  });

  it('filters by relation from the hash query', async () => {
    await renderAt('#/models?relation=FINETUNE');
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(1));
    expect(document.querySelector('.c-main .t-row')?.getAttribute('href')).toBe('#/m/alpha-finetune');
    expect(screen.getByRole('button', { name: 'Remove filter: Fine-tunes' })).toBeTruthy();
  });

  it('filters by name in the browser', async () => {
    await renderAt('#/models?q=finetune');
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(2));
    expect(window.location.hash).toBe('#/models');
  });

  it('shows the designed empty state when nothing matches', async () => {
    await renderAt('#/models?q=nothing-like-this');
    expect(await screen.findByText('No models match these filters.')).toBeTruthy();
  });

  it('offers to remove the filter that brings models back, and keeps filters in the address', async () => {
    await renderAt('#/models?q=alpha-base&relation=FINETUNE');
    expect(await screen.findByText('No models match these filters.')).toBeTruthy();
    expect(pageText()).toContain('Without ‘Fine-tunes’, 1 model matches.');
    fireEvent.click(screen.getByRole('button', { name: 'Remove ‘Fine-tunes’' }));
    await waitFor(() => expect(window.location.hash).toBe('#/models?q=alpha-base'));
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(1));
  });

  it('fills the rail from the checked files and opens it as a sheet from the Filters button', async () => {
    await renderAt('#/models');
    await waitFor(() => expect(screen.getByRole('group', { name: 'Format' })).toBeTruthy());
    expect(screen.getByRole('group', { name: 'Model tree' })).toBeTruthy();
    const button = screen.getByRole('button', { name: /^Filters/ });
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('checkbox', { name: /Fine-tunes/ }));
    await waitFor(() => expect(window.location.hash).toBe('#/models?relation=FINETUNE'));
    expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeTruthy();
  });

  it('rewrites old explorer links to the models list', async () => {
    await renderAt('#/?relation=FINETUNE');
    await waitFor(() => expect(window.location.hash).toBe('#/models?relation=FINETUNE'));
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(1));
  });

  it('marks rows whose file list could not be checked when the gateway fails', async () => {
    await renderAt('#/models', { gatewayFail: true });
    await waitFor(() => expect(screen.getAllByText(/File list could not be checked/).length).toBe(2));
  });

  it('replaces the list with the registry error when the RPC fails', async () => {
    await renderAt('#/models', { rpcFail: true });
    expect(await screen.findByText(/Couldn't reach the registry/)).toBeTruthy();
    expect(document.querySelector('.c-main .t-row')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try another RPC' }));
    expect(await screen.findByText(/Couldn't reach the registry/)).toBeTruthy();
  });
});

describe('readable model addresses', () => {
  it('opens a model by name and rewrites old id links to the name', async () => {
    await renderAt('#/m/alpha-base');
    expect(await screen.findAllByText(/Verified README text/)).not.toHaveLength(0);
    cleanup();
    await renderAt(`#/model/${IDS.repoA}/files`);
    await waitFor(() => expect(window.location.hash).toBe('#/m/alpha-base/files'));
  });
});

describe('model card (#/model/<repoId>)', () => {
  it('shows the header, the verified README and the Get it panel', async () => {
    await renderAt(`#/model/${IDS.repoA}`);
    expect(await screen.findAllByText(/Verified README text/)).not.toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('alpha-base');
    expect(screen.getAllByText('Verified').length).toBeGreaterThan(0);
    expect(screen.getByText('Matches what the publisher signed')).toBeTruthy();
    expect(screen.getByText('Text generation')).toBeTruthy();
    expect(screen.getByText('Apache-2.0')).toBeTruthy();
    const sections = screen.getByRole('navigation', { name: 'Model sections' });
    expect(within(sections).getAllByRole('link').map(link => link.textContent)).toEqual(['Model card', 'Files1', 'Versions2']);
    expect(screen.getAllByRole('button', { name: /Download model · 3 B/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Where it lives' })).toBeTruthy();
    expect(pageText()).toContain('Version 2');
    expect(pageText()).not.toMatch(/pulls|likes/i);
    expect(pageText()).not.toContain('fixture-front-matter-tag');
  });

  it('does not claim verification when the gateway fails', async () => {
    await renderAt(`#/model/${IDS.repoA}`, { gatewayFail: true });
    expect(await screen.findAllByText(/could not be checked/)).not.toHaveLength(0);
    expect(screen.getByText('Not checked')).toBeTruthy();
    expect(screen.queryByText(/Verified README text/)).toBeNull();
  });

  it('shows what a fine-tune was trained from', async () => {
    await renderAt(`#/model/${IDS.repoB}`);
    expect(await screen.findByText('Fine-tuned from')).toBeTruthy();
    const tree = screen.getByRole('heading', { name: 'Model tree' }).closest('section') as HTMLElement;
    expect(within(tree).getByRole('link').getAttribute('href')).toBe('#/m/alpha-base');
  });

  it('shows an older version from the ?commit= deep link', async () => {
    await renderAt(`#/model/${IDS.repoA}?commit=${IDS.commitA1}`);
    expect(await screen.findByText(/You are looking at Version 1/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Go to the latest, Version 2/ })).toBeTruthy();
  });

  it('shows the registry error when the RPC fails', async () => {
    await renderAt(`#/model/${IDS.repoA}`, { rpcFail: true });
    expect(await screen.findByText(/Couldn't reach the registry/)).toBeTruthy();
  });
});

describe('files (#/model/<repoId>/files)', () => {
  it('lists the files and opens a file with where it lives, a local check and proof', async () => {
    await renderAt(`#/model/${IDS.repoA}/files`);
    const name = await screen.findByRole('button', { name: 'alpha-q4.gguf' });
    expect(pageText()).toContain('1 file · 3 B in 1 build');
    expect(screen.getByRole('combobox', { name: 'Version' })).toBeTruthy();
    expect(pageText()).toContain('2 of 5');
    fireEvent.click(name);
    expect(await screen.findByRole('heading', { name: 'Where this file lives' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Check your copy' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Show proof' })[0]);
    expect(screen.getByText('Fingerprint')).toBeTruthy();
    expect(screen.getByTitle(sha256HexOfText('abc'))).toBeTruthy();
  });

  it('keeps the selected version on the links between the model tabs', async () => {
    await renderAt(`#/model/${IDS.repoA}/files?commit=${IDS.commitA1}`);
    const sections = await screen.findByRole('navigation', { name: 'Model sections' });
    fireEvent.click(within(sections).getByRole('link', { name: /Versions/ }));
    await waitFor(() => expect(window.location.hash).toBe(`#/m/alpha-base/versions?commit=${IDS.commitA1}`));
    expect(await screen.findByText('tessera pull alpha-base@v1')).toBeTruthy();
  });

  it('does not list files when the gateway fails', async () => {
    await renderAt(`#/model/${IDS.repoA}/files`, { gatewayFail: true });
    expect(await screen.findByText(/The file list could not be checked just now/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'alpha-q4.gguf' })).toBeNull();
  });
});

describe('versions (#/m/<slug>/versions)', () => {
  it('lists every version newest first with what changed and a pinned pull command', async () => {
    await renderAt('#/m/alpha-base/versions');
    const headings = await screen.findAllByRole('heading', { level: 3, name: /^Version \d$/ });
    expect(headings.map(h => h.textContent)).toEqual(['Version 2', 'Version 1']);
    expect(await screen.findByText('Initial upload')).toBeTruthy();
    expect(screen.getByText('tessera pull alpha-base@v2')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'About this history' })).toBeTruthy();
  });
});

describe('reputation (#/model/<repoId>/reputation)', () => {
  it('shows the claims warning and the records grouped by registry address', async () => {
    await renderAt(`#/model/${IDS.repoA}/reputation`);
    expect(await screen.findByText(/Anyone can deploy a registry\./)).toBeTruthy();
    expect(await screen.findAllByText(/Claims, not audits|Records are claims/)).not.toHaveLength(0);
    await waitFor(() => expect(pageText()).toContain(OWNERS.registry));
  });

  it('shows the registry error when the RPC fails', async () => {
    await renderAt(`#/model/${IDS.repoA}/reputation`, { rpcFail: true });
    expect(await screen.findByText(/Couldn't reach the registry/)).toBeTruthy();
  });
});

describe('commit route (#/commit/<hash>)', () => {
  it('opens the version the commit names on its model page', async () => {
    await renderAt(`#/commit/${IDS.commitA1}`);
    await waitFor(() => expect(window.location.hash).toBe(`#/m/alpha-base?commit=${IDS.commitA1}`));
    expect(await screen.findByText(/You are looking at Version 1/)).toBeTruthy();
  });
});

describe('staking (#/staking)', () => {
  it('shows the frozen banner, contract roles and supported tokens', async () => {
    await renderAt('#/staking');
    expect(await screen.findByRole('heading', { name: 'Security staking' })).toBeTruthy();
    expect(screen.getByText('Frozen (v1 held): REL-01, same-commit voting, SS-02, SS-06')).toBeTruthy();
    expect(await screen.findByText('Supported tokens (1)')).toBeTruthy();
    expect(await screen.findByText('Dispute threshold')).toBeTruthy();
    expect(pageText()).toContain(OWNERS.treasury);
    expect(pageText()).toContain(OWNERS.resolver);
  });

  it('shows the RPC failure state', async () => {
    await renderAt('#/staking', { rpcFail: true });
    expect(await screen.findAllByText(/Unable to load data|Could not load/)).not.toHaveLength(0);
    expect(screen.getByText('Frozen (v1 held): REL-01, same-commit voting, SS-02, SS-06')).toBeTruthy();
  });
});

describe('navigation and not-found', () => {
  it('moves between views with hash links only and marks the current section', async () => {
    await renderAt('#/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const [name, hash, heading] of [
      ['Models', '#/models', /^Models/], ['Datasets', '#/datasets', 'Datasets'],
      ['Storage', '#/storage', 'Storage that outlives any one company'], ['Docs', '#/docs', 'Quickstart'],
    ] as const) {
      fireEvent.click(within(nav).getByRole('link', { name }));
      await waitFor(() => expect(window.location.hash).toBe(hash));
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy();
      expect(within(nav).getByRole('link', { name }).getAttribute('aria-current')).toBe('page');
    }
    fireEvent.click(screen.getByRole('link', { name: 'Publish' }));
    expect(await screen.findByRole('heading', { name: 'Publishing from the web comes next' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('link', { name: 'Security bonds' })[0]);
    expect(await screen.findByRole('heading', { name: 'Security staking' })).toBeTruthy();
  });

  it('focuses the header search with "/" and searches models by name', async () => {
    await renderAt('#/');
    const search = screen.getByRole('searchbox', { name: 'Search models' });
    fireEvent.keyDown(document.body, { key: '/' });
    expect(document.activeElement).toBe(search);
    fireEvent.change(search, { target: { value: 'finetune' } });
    fireEvent.submit(search.closest('form')!);
    await waitFor(() => expect(window.location.hash).toBe('#/models?q=finetune'));
    await waitFor(() => expect(document.querySelectorAll('.c-main .t-row').length).toBe(1));
  });

  it('renders the not-found page for unknown paths and malformed ids', async () => {
    await renderAt('#/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to the home page' }).getAttribute('href')).toBe('#/');
    cleanup();
    await renderAt('#/model/0x1234');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
  });

  it('reads through eth_call, plus block and chain numbers, and nothing else', async () => {
    fx.methods.clear();
    for (const hash of ['#/', '#/models', `#/model/${IDS.repoA}`, `#/model/${IDS.repoA}/files`, `#/model/${IDS.repoA}/reputation`, '#/staking']) {
      await renderAt(hash);
      await waitFor(() => {
        expect(screen.queryByText('Opening Tessera…')).toBeNull();
        expect(screen.queryByText('Reading the registry…')).toBeNull();
        expect(screen.queryByText(/^Loading/)).toBeNull();
      });
      cleanup();
    }
    expect(fx.methods.has('eth_call')).toBe(true);
    const allowed = ['eth_call', 'eth_blockNumber', 'eth_chainId'];
    expect([...fx.methods].filter((method) => !allowed.includes(method))).toEqual([]);
  });

  it('uses relative hash links only, so the app works beneath an IPFS subpath', async () => {
    await renderAt('#/staking');
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs.length).toBeGreaterThan(0);
    // In-app links are relative hash links; the only others open the registry or the source in a new tab.
    for (const href of hrefs) expect(href?.startsWith('#/') || href?.startsWith('https://')).toBe(true);
    const external = Array.from(document.querySelectorAll('a[href^="https://"]'));
    for (const link of external) expect(link.getAttribute('rel')).toContain('noopener');
  });
});
