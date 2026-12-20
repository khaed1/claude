import { Command, Icon } from '../components/kit';
import { EXAMPLE_SLUG } from '../model/examples';

/** Publish (`#/publish`). Web publishing is Phase 2; until then this points at the CLI. */
export function PublishView() {
  return (
    <div className="c-wrap p-plain">
      <div className="p-narrow">
        <h1 className="h1">Publishing from the web comes next</h1>
        <p className="p-lede">In the next release you will publish from this page: add your files, check what will be recorded, and sign with your wallet. No account, no email, no ID check.</p>
        <div className="t-notice t-notice--info">
          <Icon name="info" size={20} />
          <div><strong>Use the command-line tool today.</strong> Publishers record models with the CLI's advanced commands. A single <code>tessera publish</code> command arrives with web publishing.</div>
        </div>
        <h2 className="h2 p-sub">Get the command-line tool</h2>
        <p className="p-body">It needs Python 3.11 or newer. The package is <code>tessera-hub</code>; the command is <code>tessera</code>.</p>
        <div className="p-cmds">
          <Command command="pip install tessera-hub" label="install command" />
          <Command command="tessera --help" label="help command" />
        </div>
        <h2 className="h2 p-sub">What you can do with it now</h2>
        <ul className="p-list">
          <li><strong>Download and check any model.</strong> <code>tessera pull {EXAMPLE_SLUG}</code></li>
          <li><strong>Check a copy you already have.</strong> <code>tessera verify PATH</code></li>
          <li><strong>Publish.</strong> The advanced commands build the file list, share the files and sign the registry record. They are listed by <code>tessera --help</code>.</li>
        </ul>
        <div className="p-actions">
          <a className="t-btn t-btn--primary" href="#/docs">Read the quickstart</a>
          <a className="t-btn t-btn--secondary" href="#/storage">How storage works</a>
        </div>
      </div>
    </div>
  );
}

/** Datasets (`#/datasets`). The registry has no model/dataset type until Phase 2. */
export function DatasetsView() {
  return (
    <div className="c-wrap p-plain">
      <h1 className="h1">Datasets</h1>
      <div className="c-list p-empty p-empty--wide" role="status">
        <span className="p-empty-icon" aria-hidden="true"><Icon name="database" size={22} /></span>
        <p className="h3">No datasets yet</p>
        <div className="p-empty-body">
          <p>Datasets are kept the same way as models: split into pieces, copied to several networks and checked against a public record. The registry can't mark an entry as a dataset yet; that comes in the next release, and datasets will be listed here.</p>
          <p>Mirroring a dataset from Hugging Face will take one command:</p>
        </div>
        <div className="p-empty-cmd">
          <Command command="tessera mirror hf:datasets/OWNER/NAME" label="mirror command" />
          <p className="m-note"><span className="t-badge t-badge--info">Coming</span> This command is not in the CLI yet. Models can be downloaded today.</p>
        </div>
        <div className="p-actions"><a className="t-btn t-btn--secondary" href="#/models">Browse models</a></div>
      </div>
    </div>
  );
}
