import { useEffect, type MouseEvent } from 'react';
import { Command, Icon } from '../../components/kit';
import { formatRoute, navigate } from '../../ui';
import { EXAMPLE_SLUG } from '../../model/examples';
import './docs.css';


const SECTIONS: { id: string; label: string }[] = [
  { id: 'install', label: 'Install' },
  { id: 'download', label: 'Download your first model' },
  { id: 'check', label: 'Check it' },
  { id: 'cli', label: 'Command reference' },
  { id: 'publish', label: 'Publish your own' },
];

function jump(event: MouseEvent<HTMLAnchorElement>, section: string) {
  event.preventDefault();
  navigate({ kind: 'docs', section }, { replace: true });
}

function SectionLink({ id, children, current }: { id: string; children: string; current?: boolean }) {
  return (
    <a href={formatRoute({ kind: 'docs', section: id })} onClick={event => jump(event, id)}
      aria-current={current ? 'location' : undefined}>{children}</a>
  );
}

/** Docs (`#/docs`, `#/docs?section=<id>`): the quickstart. Sections scroll into view. */
export default function DocsView({ section }: { section?: string }) {
  useEffect(() => {
    if (!section) return;
    const target = document.getElementById(`docs-${section}`);
    if (!target) return;
    target.scrollIntoView?.({ block: 'start' });
    target.focus({ preventScroll: true });
  }, [section]);

  return (
    <div className="c-wrap d-page">
      <div className="c-split">
        <aside className="c-rail d-rail" aria-label="Docs">
          <nav aria-label="Docs pages">
            <div><h2 className="d-h">Get started</h2><ul>
              <li><a href="#/docs" aria-current={section ? undefined : 'page'}>Quickstart</a></li>
              <li><SectionLink id="install" current={section === 'install'}>Install the CLI</SectionLink></li>
              <li><SectionLink id="download" current={section === 'download'}>Download a model</SectionLink></li>
              <li><SectionLink id="check" current={section === 'check'}>Check a download</SectionLink></li>
              <li><SectionLink id="publish" current={section === 'publish'}>Publish a model</SectionLink></li>
            </ul></div>
            <div><h2 className="d-h">Concepts</h2><ul>
              <li><a href="#/storage">Copies and networks</a></li>
              <li><a href="#/staking">Security bonds</a></li>
            </ul></div>
            <div><h2 className="d-h">Reference</h2><ul>
              <li><SectionLink id="cli" current={section === 'cli'}>CLI commands</SectionLink></li>
              <li><a href="https://sepolia.etherscan.io/address/0x733e096be00cd6c20ef0ee06258f4bf48ff3324b" target="_blank" rel="noreferrer noopener">Registry contract</a></li>
            </ul></div>
          </nav>
        </aside>

        <div className="c-main">
          <article className="c-prose d-prose">
            <h1 className="h1">Quickstart</h1>
            <p className="d-lede">Download a model and check that it is exactly what the publisher released. It takes about five minutes. You need Python 3.11 or newer and a terminal.</p>

            <div className="t-notice t-notice--info">
              <Icon name="info" size={20} />
              <div><strong>You never need an account to download.</strong> No sign-up, no API key, no wallet.</div>
            </div>

            <h2 id="docs-install" tabIndex={-1}>Install</h2>
            <p>Install the command-line tool from PyPI. The package is called <code>tessera-hub</code>; the command it installs is <code>tessera</code>. It works on macOS, Linux and Windows.</p>
            <Command command="pip install tessera-hub" label="install command" />
            <p>Check that it worked. You should see a version number.</p>
            <Command command="tessera --version" label="version command" />

            <h2 id="docs-download" tabIndex={-1}>Download your first model</h2>
            <p>Models are named the way they are recorded in the registry. Start with a small one: SmolLM2-135M-Instruct is about 270 MB.</p>
            <Command command={`tessera pull ${EXAMPLE_SLUG}`} label="pull command" />
            <p>The tool reads the model's file list from the registry, downloads each file from a copy that answers, checks it against the publisher's fingerprint and saves it under <code>~/tessera/models</code>. If the connection drops, run the same command again and it carries on.</p>
            <p>For an older version, a specific build or another folder, add options. <code>@v1</code> is version 1; <code>--build</code> picks one of the model's builds.</p>
            <Command command={`tessera pull ${EXAMPLE_SLUG}@v1 --out ./smollm2`} label="pull command with options" />

            <h2 id="docs-check" tabIndex={-1}>Check it</h2>
            <p>Every download is checked automatically. You can also check a copy yourself, wherever it came from: a colleague's drive, a mirror, or a folder you downloaded months ago.</p>
            <Command command="tessera verify ./smollm2" label="verify command" />
            <p>Point it at the folder you downloaded into. The tool reads each file's fingerprint from the public registry and compares it with your copy. If even one byte differs, it tells you which file. Add <code>--proof</code> to print the raw record: the version id, the file list's address and who signed it.</p>
            <Command command="tessera verify ./smollm2 --proof" label="verify with proof command" />

            <h2 id="docs-cli" tabIndex={-1}>Command reference</h2>
            <div className="c-scroll">
              <table className="c-table d-table">
                <thead><tr><th scope="col" style={{ width: '42%' }}>Command</th><th scope="col" style={{ width: '58%' }}>What it does</th></tr></thead>
                <tbody>
                  <tr><td><code>tessera pull NAME[@vN] [--build NAME] [--out DIR]</code></td><td>Download a model version and check every file.</td></tr>
                  <tr><td><code>tessera verify PATH [--proof]</code></td><td>Check files on your disk against the registry.</td></tr>
                  <tr><td><code>tessera --version</code></td><td>Print the installed version.</td></tr>
                  <tr><td><code>tessera publish</code> <span className="t-badge t-badge--info">Coming</span></td><td>Publish a folder as a new model or version in one step.</td></tr>
                  <tr><td><code>tessera mirror hf:…</code> <span className="t-badge t-badge--info">Coming</span></td><td>Copy a model or dataset from Hugging Face.</td></tr>
                </tbody>
              </table>
            </div>
            <p>Run <code>tessera pull --help</code> for every option, including <code>--source</code> to use only one kind of copy.</p>

            <h2 id="docs-publish" tabIndex={-1}>Publish your own</h2>
            <div className="t-notice t-notice--info">
              <Icon name="clock" size={20} />
              <div><strong>One-step publishing is coming.</strong> A single <code>tessera publish</code> command, and publishing from this site, are the next release.</div>
            </div>
            <p>When it arrives, you will point the tool at a folder with your weights and a README. It shares your files over BitTorrent and IPFS and asks your wallet to sign a record in the registry with each file's fingerprint. The registry is on the Sepolia testnet for now, so the network fee is paid with free test ETH.</p>
            <p>To keep a copy that lasts whether or not anyone is seeding, see <a href="#/storage">Keep a model alive</a>.</p>

            <a className="d-next" href="#/storage">
              <span><span className="d-next-k">Next</span><span className="d-next-t">Concepts: Copies and networks</span></span>
              <Icon name="arrowRight" size={20} />
            </a>
          </article>
        </div>

        <aside className="c-side d-side" aria-label="On this page">
          <h2 className="d-h">On this page</h2>
          <ul>{SECTIONS.map(item => <li key={item.id}><SectionLink id={item.id} current={section === item.id}>{item.label}</SectionLink></li>)}</ul>
        </aside>
      </div>
    </div>
  );
}
