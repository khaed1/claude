import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from '../src/App';
import { resolveSettings, settings } from '../src/settings';
import { buildFixtures, testSettings, type Fixtures } from './e2e/fixtures';
import './patience';

let fx: Fixtures;

beforeAll(async () => {
  fx = await buildFixtures();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('settings', () => {
  it('defaults to Sepolia and the configured contracts and gateways', () => {
    expect(settings.chainId).toBe(11155111);
    expect(settings.chain.id).toBe(11155111);
    expect(settings.rpcUrl).toBe('https://ethereum-sepolia-rpc.publicnode.com/');
    expect(settings.ipfsGatewayUrl).toBe('https://gateway.pinata.cloud/ipfs/');
    expect(settings.arweaveGatewayUrl).toBe('https://arweave.net/');
    expect(settings.modelRegistryAddress).toBe('0x733e096be00cd6c20ef0ee06258f4bf48ff3324b');
    expect(settings.agentReputationAdapterAddress).toBe('0xfd79f7f9e45f8cdafa5950c000f3a83a83fac026');
    expect(settings.securityStakingAddress).toBe('0xbdff2623234cc113f38011cffd5b0eb2c42a5ad5');
  });

  it('resolves valid overrides and rejects invalid URLs and addresses', () => {
    const custom = resolveSettings({ rpcUrl: 'https://rpc.example.test', ipfsGatewayUrl: 'https://ipfs.example.test/path', modelRegistryAddress: '0x0000000000000000000000000000000000000001' });
    expect(custom.rpcUrl).toBe('https://rpc.example.test/');
    expect(custom.ipfsGatewayUrl).toBe('https://ipfs.example.test/path');
    expect(custom.modelRegistryAddress).toBe('0x0000000000000000000000000000000000000001');
    expect(() => resolveSettings({ rpcUrl: 'http://rpc.example.test' })).toThrow(/HTTPS/);
    expect(() => resolveSettings({ securityStakingAddress: 'not-an-address' })).toThrow(/address/);
  });
});

describe('hash navigation', () => {
  it('navigates between Home, the models list and staking beneath a deployment subpath', async () => {
    window.history.replaceState(null, '', '/preview/tessera/index.html#/');
    render(<App transport={fx.rpc()} fetch={fx.gateway()} settings={testSettings} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Open models, held by everyone.' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Models' }));
    await waitFor(() => expect(window.location.hash).toBe('#/models'));
    expect(window.location.pathname).toBe('/preview/tessera/index.html');
    expect(await screen.findByRole('heading', { level: 1, name: /^Models/ })).toBeTruthy();
    window.location.hash = '#/staking';
    expect(await screen.findByRole('heading', { name: 'Security staking' })).toBeTruthy();
    expect(screen.getByText('Frozen (v1 held): REL-01, same-commit voting, SS-02, SS-06')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('link', { name: 'Tessera home' })[0]);
    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Open models, held by everyone.' })).toBeTruthy();
  });
});
