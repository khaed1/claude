import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHub, HubProvider, type Hub, type RegistryRecord } from '../src/data';
import { openCache } from '../src/storage';
import ModelPage from '../src/views/model';
import { buildFixtures, IDS, testSettings, type Fixtures } from './e2e/fixtures';
import './patience';

let fx: Fixtures;
let sequence = 0;
const TX = `0x${'ab'.repeat(32)}` as const;

beforeAll(async () => {
  fx = await buildFixtures();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

/** The fixture registry and gateway, with a second build added and the registry record lookup faked. */
async function hubWith(options: { twoBuilds?: boolean; record?: Hub['record'] } = {}): Promise<Hub> {
  const cache = await openCache({ name: `panels-${(sequence += 1)}` });
  const real = createHub({ settings: testSettings, cache, transport: fx.rpc(), fetch: fx.gateway() });
  return {
    ...real,
    record: options.record ?? (async () => ({ ok: true, data: { blockNumber: 12_369_259n, transactionHash: TX } as RegistryRecord })),
    async repo(repoId) {
      const result = await real.repo(repoId);
      if (!options.twoBuilds || !result.ok || !result.data.manifest?.ok) return result;
      const manifest = result.data.manifest.manifest;
      const extra = { ...manifest.builds[0], id: 'q8', quantization: 'Q8_0', sizeBytes: 5 };
      return { ok: true, data: { ...result.data, manifest: { ...result.data.manifest, manifest: { ...manifest, builds: [...manifest.builds, extra] } } } };
    },
  };
}

async function renderPage(hub: Hub, tab: 'card' | 'files' | 'versions' = 'card') {
  render(<HubProvider hub={hub}><ModelPage repoId={IDS.repoA} slug="alpha-base" tab={tab} /></HubProvider>);
  return screen.findByRole('navigation', { name: 'Model sections' });
}

describe('build picker', () => {
  it('lists each build and changes the download size and CLI command with the choice', async () => {
    await renderPage(await hubWith({ twoBuilds: true }));
    const picker = (await screen.findByText('Build')).closest('fieldset') as HTMLElement;
    const radios = within(picker).getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(within(picker).getByText('GGUF Q4_K_M')).toBeTruthy();
    expect(within(picker).getByText('GGUF Q8_0')).toBeTruthy();
    expect((radios[0] as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getAllByRole('button', { name: 'Use with CLI' })[0]);
    expect(screen.getByText('tessera pull alpha-base --build q4')).toBeTruthy();

    fireEvent.click(radios[1]);
    expect((radios[1] as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByRole('button', { name: /Download model · 5 B/ }).length).toBeGreaterThan(0);
    expect(screen.getByText('tessera pull alpha-base --build q8')).toBeTruthy();
  });

  it('shows a single build as a line, and the command without --build', async () => {
    await renderPage(await hubWith());
    await screen.findAllByRole('button', { name: /Download model · 3 B/ });
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Use with CLI' })[0]);
    expect(screen.getByText('tessera pull alpha-base')).toBeTruthy();
  });
});

describe('proof rows', () => {
  it('shows the version id, manifest CID, registry block with its transaction, and the signer', async () => {
    const record = vi.fn<Hub['record']>(async () => ({ ok: true, data: { blockNumber: 12_369_259n, transactionHash: TX } }));
    await renderPage(await hubWith({ record }));
    const panel = (await screen.findByRole('heading', { name: 'Get it' })).closest('section') as HTMLElement;
    expect(record).not.toHaveBeenCalled();
    fireEvent.click(within(panel).getByRole('button', { name: 'Show proof' }));
    expect(within(panel).getByText('Version id')).toBeTruthy();
    expect(within(panel).getByTitle(IDS.commitA2)).toBeTruthy();
    expect(within(panel).getByText('Manifest CID')).toBeTruthy();
    expect(await within(panel).findByText('Sepolia · block 12,369,259')).toBeTruthy();
    const links = within(panel).getAllByRole('link', { name: /block explorer/ });
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      `https://sepolia.etherscan.io/tx/${TX}`,
      expect.stringMatching(/^https:\/\/sepolia\.etherscan\.io\/address\/0x/),
    ]);
    expect(within(panel).getByText('Signed by')).toBeTruthy();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ commitHash: IDS.commitA2 }));
  });

  it('falls back to the recorded time when the block cannot be found', async () => {
    await renderPage(await hubWith({ record: async () => ({ ok: false, error: { code: 'NOT_FOUND', message: 'x' } }) }));
    const panel = (await screen.findByRole('heading', { name: 'Get it' })).closest('section') as HTMLElement;
    fireEvent.click(within(panel).getByRole('button', { name: 'Show proof' }));
    expect(await within(panel).findByText(/^Recorded \d{4}-\d\d-\d\d \d\d:\d\d UTC$/)).toBeTruthy();
  });
});

describe('check your copy', () => {
  async function openFile() {
    await renderPage(await hubWith(), 'files');
    fireEvent.click(await screen.findByRole('button', { name: 'alpha-q4.gguf' }));
    return screen.findByLabelText(/Choose alpha-q4.gguf/);
  }

  /** jsdom's File has no stream(); give it one, as browsers do. */
  function file(text: string) {
    return Object.assign(new File([text], 'alpha-q4.gguf'), { stream: () => new Response(text).body as ReadableStream<Uint8Array> });
  }

  it('says the copy matches when the bytes are the signed ones', async () => {
    const input = await openFile();
    fireEvent.change(input, { target: { files: [file('abc')] } });
    expect(await screen.findByText('Your copy matches.')).toBeTruthy();
  });

  it('says the copy is different when a byte changed', async () => {
    const input = await openFile();
    fireEvent.change(input, { target: { files: [file('abd')] } });
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Your copy is different.');
    expect(alert.textContent).toContain('has the right size but different bytes');
  });
});

describe('versions', () => {
  it('lists versions with their diff, Browse files links and a pinned command', async () => {
    await renderPage(await hubWith(), 'versions');
    const rows = await screen.findAllByRole('heading', { level: 3, name: /^Version \d$/ });
    expect(rows.map(row => row.textContent)).toEqual(['Version 2', 'Version 1']);
    await waitFor(() => expect(screen.getByText('Initial upload')).toBeTruthy());
    const browse = screen.getAllByRole('link', { name: /Browse files|Open this version/ });
    expect(browse.length).toBeGreaterThan(0);
    expect(screen.getByText('tessera pull alpha-base@v2')).toBeTruthy();
  });
});
