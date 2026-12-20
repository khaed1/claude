import 'fake-indexeddb/auto';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from '../src/App';
import { openCache } from '../src/storage';
import { declarations } from './css';
import { buildFixtures, IDS, README_ALPHA_FRONT_MATTER, readmeAlpha, testSettings, type Fixtures } from './e2e/fixtures';
import './patience';

let fx: Fixtures;
let sequence = 0;

beforeAll(async () => {
  fx = await buildFixtures();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

async function renderApp(hash: string) {
  window.history.replaceState(null, '', `/ipfs/preview/index.html${hash}`);
  const cache = await openCache({ name: `tabs-${(sequence += 1)}` });
  render(<App transport={fx.rpc()} fetch={fx.gateway()} cache={cache} settings={testSettings} />);
}

async function renderAt(hash: string) {
  await renderApp(hash);
  return screen.findByRole('navigation', { name: 'Model sections' });
}

describe('model route tabs', () => {
  it('renders three design-system tab links with the model card marked active', async () => {
    const nav = await renderAt(`#/model/${IDS.repoA}`);
    expect(nav.classList.contains('t-tabs')).toBe(true);
    const tabs = within(nav).getAllByRole('link');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Model card', 'Files1', 'Versions2']);
    for (const tab of tabs) {
      expect(tab.classList.contains('t-tab')).toBe(true);
      // Real links: reachable with Tab and activated with Enter, no tabindex tricks.
      expect(tab.getAttribute('href')).toMatch(/^#\/m\/alpha-base/);
      expect(tab.hasAttribute('tabindex')).toBe(false);
    }
    expect(tabs.map((tab) => tab.getAttribute('aria-current'))).toEqual(['page', null, null]);
    expect(within(tabs[1]).getByText('1').className).toBe('count');
  });

  it.each([
    ['files', /^Files/],
    ['versions', /^Versions/],
  ])('marks only the %s tab on its route and keeps the selected version in every link', async (path, label) => {
    const nav = await renderAt(`#/model/${IDS.repoA}/${path}?commit=${IDS.commitA1}`);
    const tabs = within(nav).getAllByRole('link');
    const current = tabs.filter((tab) => tab.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toMatch(label);
    for (const tab of tabs) expect(tab.getAttribute('href')).toContain(`commit=${IDS.commitA1}`);
  });

  it('can be focused from the keyboard', async () => {
    const nav = await renderAt(`#/model/${IDS.repoA}/files`);
    const files = within(nav).getByRole('link', { name: /Files/ });
    files.focus();
    expect(document.activeElement).toBe(files);
  });

  it('does not render the tab list on routes that are not a model', async () => {
    await renderApp('#/staking');
    await screen.findAllByText(/Frozen/);
    expect(screen.queryByRole('navigation', { name: 'Model sections' })).toBeNull();
  });
});

describe('model route tab styles', () => {
  it('marks the current tab with the lapis underline and scrolls sideways on phones', () => {
    expect(declarations('src/styles/tessera.css', '.t-tab[aria-current="page"]')['border-bottom-color']).toBe('var(--lapis)');
    const tabs = declarations('src/views/model/model.css', '.md-tabs');
    expect(tabs['overflow-x']).toBe('auto');
    expect(tabs['flex-wrap']).toBe('nowrap');
    expect(declarations('src/views/model/model.css', '.md-tabs .t-tab').flex).toBe('none');
  });

  it('draws a visible focus ring on the tabs', () => {
    expect(declarations('src/views/model/model.css', '.md-tabs .t-tab:focus-visible').outline).toBe('2px solid var(--lapis)');
  });
});

describe('model card README through the app', () => {
  it('verifies the README with its front matter and renders only the body, one level down', async () => {
    await renderAt(`#/model/${IDS.repoA}`);
    expect(await screen.findByRole('heading', { level: 2, name: 'Alpha base' })).toBeTruthy();
    expect(screen.getByText('Matches what the publisher signed')).toBeTruthy();
    expect(screen.getByText(/metadata block is hidden/)).toBeTruthy();
    const page = document.body.textContent ?? '';
    expect(readmeAlpha.startsWith(README_ALPHA_FRONT_MATTER)).toBe(true);
    expect(page).not.toContain('fixture-front-matter-tag');
    expect(page).not.toContain('pipeline_tag');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('does not claim hidden front matter for a README without any', async () => {
    await renderAt(`#/model/${IDS.repoB}`);
    expect(await screen.findByRole('heading', { name: 'Alpha finetune' })).toBeTruthy();
    expect(screen.queryByText(/metadata block is hidden/)).toBeNull();
  });
});
