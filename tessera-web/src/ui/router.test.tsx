import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import {
  MEMORY_SIZES, MODEL_RELATIONS, MODEL_SORTS, NETWORKS, PARAM_RANGES, formatRoute, isLegacyHash, modelHref, navigate, parseHash, repoIdOfSlug, useRoute,
} from './index';
import type { Bytes32, Route } from './index';
import '../../test/patience';

const repoId: Bytes32 = `0x${'aB'.repeat(32)}`;
const commitHash: Bytes32 = `0x${'cD'.repeat(32)}`;
const noFetch = vi.fn(() => { throw new Error('Tests must not access the network.'); });

beforeEach(() => {
  vi.stubGlobal('fetch', noFetch);
  window.history.replaceState(null, '', '/ipfs/example-directory/index.html?gateway=1#/');
});

afterEach(() => {
  cleanup();
  expect(noFetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const slug = 'archive/timm/resnet18.a1_in1k';
const slugId = repoIdOfSlug(slug);

const routes: Route[] = [
  { kind: 'home' },
  { kind: 'models', query: {} },
  { kind: 'models', query: { q: 'a/b + café & = ? # %', relation: ['FINETUNE', 'MERGE'], net: ['filecoin'], format: ['gguf'], sort: 'name' } },
  ...MODEL_RELATIONS.map((relation): Route => ({ kind: 'models', query: { relation: [relation] } })),
  ...NETWORKS.map((net): Route => ({ kind: 'models', query: { net: [net] } })),
  { kind: 'models', query: { q: '<script>javascript:alert(1)</script>' } },
  {
    kind: 'models',
    query: {
      q: 'chat', task: ['text-generation', 'image-classification'], mem: 16, params: ['0-1', '70-'], format: ['gguf', 'onnx'],
      license: ['apache-2.0', 'llama3.1'], lang: ['en', 'zh-cn'], relation: ['ADAPTER'], net: ['arweave', 'ipfs'], copies: 3, sort: 'copies',
    },
  },
  ...MEMORY_SIZES.map((mem): Route => ({ kind: 'models', query: { mem } })),
  ...PARAM_RANGES.map((range): Route => ({ kind: 'models', query: { params: [range] } })),
  ...MODEL_SORTS.filter(sort => sort !== 'updated').map((sort): Route => ({ kind: 'models', query: { sort } })),
  { kind: 'model', repoId, tab: 'card' },
  { kind: 'model', repoId, tab: 'files' },
  { kind: 'model', repoId, tab: 'reputation' },
  { kind: 'model', repoId, tab: 'card', commit: commitHash },
  { kind: 'model', repoId, tab: 'files', commit: commitHash },
  { kind: 'model', repoId, tab: 'reputation', commit: commitHash },
  { kind: 'model', repoId: slugId, slug, tab: 'card' },
  { kind: 'model', repoId: slugId, slug, tab: 'files', commit: commitHash },
  { kind: 'model', repoId: slugId, slug, tab: 'reputation' },
  { kind: 'commit', commitHash },
  { kind: 'datasets' },
  { kind: 'storage' },
  { kind: 'docs' },
  { kind: 'docs', section: 'install' },
  { kind: 'publish' },
  { kind: 'staking' },
  { kind: 'notFound', hash: '#/unknown?why=missing' },
];

describe('route serialization', () => {
  it.each(routes)('round-trips $kind $tab $query $commit $slug', (route) => {
    expect(parseHash(formatRoute(route))).toEqual(route);
  });

  it('uses only hash paths and serializes filters in a stable order', () => {
    expect(formatRoute(routes[2])).toBe('#/models?q=a%2Fb+%2B+caf%C3%A9+%26+%3D+%3F+%23+%25&format=gguf&relation=FINETUNE,MERGE&net=filecoin&sort=name');
    expect(formatRoute({ kind: 'models', query: { mem: 8, task: ['text-generation'], copies: 3, lang: ['ar'] } }))
      .toBe('#/models?task=text-generation&lang=ar&mem=8&copies=3');
    expect(formatRoute({ kind: 'model', repoId, tab: 'files', commit: commitHash })).toBe(`#/model/${repoId}/files?commit=${commitHash}`);
    expect(formatRoute({ kind: 'model', repoId: slugId, slug, tab: 'files' })).toBe(`#/m/${slug}/files`);
    expect(modelHref(slug)).toBe(`#/m/${slug}`);
  });

  it.each(['', '#/'])('treats %j as Home', (hash) => {
    expect(parseHash(hash)).toEqual({ kind: 'home' });
  });

  it('treats an empty models query as the unfiltered list and drops the default sort', () => {
    expect(parseHash('#/models?q=&relation=&net=&format=&sort=')).toEqual({ kind: 'models', query: {} });
    expect(parseHash('#/models?sort=updated')).toEqual({ kind: 'models', query: {} });
    expect(formatRoute({ kind: 'models', query: { sort: 'updated', relation: [] } })).toBe('#/models');
    expect(parseHash('#/models?task=&mem=&params=&license=&lang=&copies=')).toEqual({ kind: 'models', query: {} });
  });

  it('reads list filters case-insensitively and refuses values outside each filter', () => {
    expect(parseHash('#/models?license=Apache-2.0&lang=AR&task=Text-Generation')).toEqual({
      kind: 'models', query: { task: ['text-generation'], license: ['apache-2.0'], lang: ['ar'] },
    });
    for (const bad of ['mem=12', 'mem=08', 'mem=1e1', 'copies=1', 'copies=9', 'params=1-2', 'sort=trending', 'task=a%20b', 'lang=e_n']) {
      expect(parseHash(`#/models?${bad}`)).toEqual({ kind: 'notFound', hash: `#/models?${bad}` });
    }
    expect(() => formatRoute({ kind: 'models', query: { mem: 12 } } as unknown as Route)).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'models', query: { copies: 1 } })).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'models', query: { license: ['a b'] } })).toThrow(TypeError);
  });

  it('reads named model routes as keccak256 of the slug, the registry repoId', () => {
    const route = parseHash('#/m/e2e-test/demo-ft/files?commit=' + commitHash);
    expect(route).toEqual({ kind: 'model', repoId: repoIdOfSlug('e2e-test/demo-ft'), slug: 'e2e-test/demo-ft', tab: 'files', commit: commitHash });
    // Matches ModelRegistry.repoIdOf("e2e-test/demo-ft") on Sepolia.
    expect(repoIdOfSlug('e2e-test/demo-ft')).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('falls back to the id form when a slug would read as a tab or does not name the id', () => {
    const tabby = 'acme/files';
    expect(formatRoute({ kind: 'model', repoId: repoIdOfSlug(tabby), slug: tabby, tab: 'card' })).toBe(`#/model/${repoIdOfSlug(tabby)}`);
    expect(formatRoute({ kind: 'model', repoId, slug, tab: 'card' })).toBe(`#/model/${repoId}`);
  });

  it('maps old explorer links to the models list and flags them for rewriting', () => {
    expect(parseHash('#/?relation=FINETUNE&q=alpha')).toEqual({ kind: 'models', query: { q: 'alpha', relation: ['FINETUNE'] } });
    expect(parseHash('#/?format=gguf&quant=Q4_K_M&vram=8.5')).toEqual({ kind: 'models', query: { format: ['gguf'] } });
    expect(isLegacyHash('#/?relation=FINETUNE')).toBe(true);
    expect(isLegacyHash('#/models?relation=FINETUNE')).toBe(false);
    expect(isLegacyHash('#/')).toBe(false);
  });

  it('refuses malformed constructed IDs, tabs, and query controls', () => {
    expect(() => formatRoute({ kind: 'model', repoId: '0x1234', tab: 'card' })).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'model', repoId, tab: 'card', commit: '0xab' })).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'commit', commitHash: '0xxyz' })).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'model', repoId, tab: 'admin' } as unknown as Route)).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'models', query: { q: 'a\u0000b' } })).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'models', query: { relation: ['BAD'] } } as unknown as Route)).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'models', query: { net: ['ftp'] } } as unknown as Route)).toThrow(TypeError);
    expect(() => formatRoute({ kind: 'docs', section: '../x' })).toThrow(TypeError);
  });
});

describe('hostile and unknown hashes', () => {
  const hostile = [
    '#', '#staking', 'staking', '/staking', 'https://other.invalid/#/staking', 'javascript:alert(1)',
    '#//staking', '#/staking/', '#/STAKING', '#/staking?x=1', '#/staking#/', '#/../staking',
    '#/%73taking', '#/%2e%2e/staking', '#/model', '#/model/0x1234', `#/model/${repoId}/extra`,
    `#/model/${repoId}/files/more`, `#/model/${repoId}/`, `#/model/${repoId.replace('0x', '0X')}`,
    `#/model/${'f'.repeat(64)}`, `#/model/0x${'g'.repeat(64)}`, `#/model/0x${'a'.repeat(63)}`,
    `#/model/0x${'a'.repeat(65)}`, `#/model/%30x${'a'.repeat(64)}`, `#/model/${repoId}%2ffiles`,
    `#/model/${repoId}?commit=`, `#/model/${repoId}?commit=0xab`, `#/model/${repoId}?q=x`,
    `#/model/${repoId}?commit=${commitHash}&commit=${commitHash}`, `#/model/${repoId}?commit=%zz`,
    '#/m/', '#/m/ab', '#/m/-abc', '#/m/abc-', '#/m/a b c', '#/m/a%2Fb', '#/m/abc?q=1',
    `#/m/${'a'.repeat(97)}`,
    '#/commit/0xab', `#/commit/${commitHash}/files`, `#/commit/${commitHash}?commit=${commitHash}`,
    '#/models?relation=base', '#/models?relation=unknown', '#/models?relation=5', '#/models?net=ftp',
    '#/models?sort=size', '#/models?format=a%20b', '#/models?vram=8', '#/models/', '#/docs?section=A',
    '#/docs?x=1', '#/datasets?q=1',
    '#/?relation=base', '#/?relation=FINETUNE,MERGE', '#/?vram=-1', '#/?vram=NaN', '#/?vram=1e2',
    '#/?q=x&q=y', '#/?q=x&%71=y', '#/?__proto__=x', '#/?redirect=https://other.invalid',
    '#/?q=%', '#/?q=%GG', '#/?q=%C0%AF', '#/?q=%ED%A0%80', '#/?q=%E0%A4%A',
    '#/?q=%00', '#/?q=%0A', '#/?q=%7f', '#/?q=a\nb', '#/staking\u0000', '#/\\staking',
  ];
  it.each(hostile)('preserves %j as notFound without throwing', (hash) => {
    expect(parseHash(hash)).toEqual({ kind: 'notFound', hash });
    expect(formatRoute(parseHash(hash))).toBe(hash);
  });

  it('treats encoded separators as query data, never as a new path or key', () => {
    expect(parseHash('#/models?q=%23%2Fstaking%3Fx%3D1%26relation%3DMERGE')).toEqual({
      kind: 'models', query: { q: '#/staking?x=1&relation=MERGE' },
    });
  });
});

describe('browser navigation and subscription', () => {
  it('navigates every known route without touching the IPFS path or gateway query', async () => {
    const path = window.location.pathname;
    const query = window.location.search;
    const origin = window.location.origin;
    for (const route of routes.filter((item) => item.kind !== 'notFound')) {
      navigate(route);
      await waitFor(() => expect(window.location.hash).toBe(formatRoute(route)));
      expect(window.location.pathname).toBe(path);
      expect(window.location.search).toBe(query);
      expect(window.location.origin).toBe(origin);
    }
  });

  it('rejects external notFound targets without changing location', () => {
    expect(() => navigate({ kind: 'notFound', hash: 'https://other.invalid' })).toThrow(TypeError);
    expect(window.location.hash).toBe('#/');
    navigate({ kind: 'notFound', hash: '#/unavailable' });
    expect(window.location.hash).toBe('#/unavailable');
  });

  it('subscribes to navigate, direct hash changes, and native history traversal', async () => {
    function CurrentRoute() { return <output>{JSON.stringify(useRoute())}</output>; }
    render(<StrictMode><CurrentRoute /></StrictMode>);
    expect(screen.getByRole('status').textContent).toBe(JSON.stringify({ kind: 'home' }));
    act(() => navigate({ kind: 'staking' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(JSON.stringify({ kind: 'staking' })));
    act(() => { window.location.hash = `#/commit/${commitHash}`; });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(JSON.stringify({ kind: 'commit', commitHash })));
    act(() => window.history.back());
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(JSON.stringify({ kind: 'staking' })));
    act(() => window.history.forward());
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(JSON.stringify({ kind: 'commit', commitHash })));
  });

  it('keeps snapshots stable and removes all StrictMode subscriptions', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { result, rerender, unmount } = renderHook(useRoute, { wrapper: StrictMode });
    const snapshot = result.current;
    rerender();
    expect(result.current).toBe(snapshot);
    unmount();
    const subscriptions = add.mock.calls.filter(([event]) => event === 'hashchange');
    const removals = remove.mock.calls.filter(([event]) => event === 'hashchange');
    expect(subscriptions.length).toBeGreaterThan(0);
    expect(removals).toEqual(subscriptions);
  });
});
