import type { Commit, ContentSuccess, LoadState, RepoRow } from '../../data';
import type { Bytes32 } from '../../ui';

/** Everything a model page tab needs about the repository and the version shown. */
export interface ModelContext {
  readonly row: RepoRow;
  readonly repoId: Bytes32;
  readonly slug: string;
  /** The model's short name (last slug segment). */
  readonly name: string;
  /** The version shown: the head unless `?commit=` picked another. */
  readonly commit: Commit;
  /** The verified manifest of that version, or null when it could not be checked. */
  readonly content: ContentSuccess | null;
  readonly contentError: string | null;
  /** 1-based version number of `commit`. */
  readonly version: number;
  readonly latest: number;
  readonly isLatest: boolean;
  /** The `?commit=` value to keep in links, when an older version is shown. */
  readonly routeCommit: Bytes32 | undefined;
  readonly history: LoadState<Commit[]>;
  /** The base model's slug for derivatives, when it could be read. */
  readonly baseSlug: string | null;
}
