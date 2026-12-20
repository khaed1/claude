import type { ReactNode } from 'react';
import { useRpc } from '../shell/Shell';
import { Icon } from './kit';

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Shown in place of a list when the registry can't be read. */
export function RegistryError({ onRetry, compact = false }: { onRetry: () => void; compact?: boolean }) {
  const rpc = useRpc();
  return (
    <div className="t-notice t-notice--danger p-error" role="alert">
      <Icon name="offline" size={20} />
      <div>
        <strong>Couldn't reach the registry.</strong> Your network may block it, or the public endpoint
        {rpc.url ? <> (<span className="p-host">{hostOf(rpc.url)}</span>)</> : null} is busy.
        {!compact && ' Pages you opened before may still show from this browser\'s copy.'}
        <div className="p-error-actions">
          {rpc.count > 1 && (
            <button className="t-btn t-btn--secondary t-btn--sm" type="button" onClick={rpc.next}>Try another RPC</button>
          )}
          <button className="t-btn t-btn--ghost t-btn--sm" type="button" onClick={onRetry}>Try again</button>
        </div>
      </div>
    </div>
  );
}

/** A calm, designed empty state inside a list frame. */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="c-list p-empty" role="status">
      <p className="h3">{title}</p>
      {children && <div className="p-empty-body">{children}</div>}
      {action && <div className="p-empty-action">{action}</div>}
    </div>
  );
}
