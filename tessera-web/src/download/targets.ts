/**
 * Where a checked download is written.
 *
 *  - Folder (Chrome, Edge): the File System Access API writes each file
 *    straight to a folder the person picks, while it is being checked. A file
 *    that fails its check is deleted again.
 *  - Browser downloads (Firefox, Safari, or when the picker is refused): each
 *    file is held in memory until its check passes, then handed to the browser
 *    as a normal download. Files above {@link BLOB_LIMIT} are too big to hold
 *    and are offered as a plain link instead, unchecked.
 */
import type { Sink, SinkFactory } from './fetchFile';

/** Largest file held in memory for a checked browser download (512 MB). */
export const BLOB_LIMIT = 512_000_000;

/** The subset of the File System Access API used here (not in lib.dom yet everywhere). */
interface WritableLike {
  write(data: Uint8Array): Promise<void>;
  seek(position: number): Promise<void>;
  truncate(size: number): Promise<void>;
  close(): Promise<void>;
  abort(): Promise<void>;
}
interface FileHandleLike {
  readonly kind: 'file';
  readonly name: string;
  createWritable(options?: { keepExistingData?: boolean }): Promise<WritableLike>;
}
export interface DirectoryHandleLike {
  readonly kind: 'directory';
  readonly name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandleLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>;
  removeEntry(name: string): Promise<void>;
}
type PickerWindow = Window & {
  showDirectoryPicker?: (options?: { mode?: 'readwrite'; id?: string }) => Promise<DirectoryHandleLike>;
  showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<FileHandleLike>;
};

export interface Target {
  readonly kind: 'folder' | 'browser';
  /** Folder name, for "Saved to <name>". */
  readonly name?: string;
  /** False when this file cannot be checked on this target (too big for memory). */
  canCheck(sizeBytes: number): boolean;
  sinkFor(path: string): SinkFactory;
}

/** True when this browser can write a checked download straight to a folder. */
export function canWriteFolders(win: Window = window): boolean {
  return typeof (win as PickerWindow).showDirectoryPicker === 'function';
}

/** Ask for a folder. Null when the browser has no picker; throws AbortError when the person cancels. */
export async function pickFolder(win: Window = window): Promise<DirectoryHandleLike | null> {
  const picker = (win as PickerWindow).showDirectoryPicker;
  if (typeof picker !== 'function') return null;
  return picker.call(win, { mode: 'readwrite', id: 'tessera-downloads' });
}

function splitPath(path: string): { dirs: string[]; name: string } {
  const parts = path.split('/').filter(part => part && part !== '.' && part !== '..');
  return { dirs: parts.slice(0, -1), name: parts[parts.length - 1] ?? 'file' };
}

/** Writes into `root`, creating sub-folders for paths such as `runs/a/b.bin`. */
export function folderTarget(root: DirectoryHandleLike): Target {
  return {
    kind: 'folder',
    name: root.name,
    canCheck: () => true,
    sinkFor(path) {
      const { dirs, name } = splitPath(path);
      return async (offset) => {
        let dir = root;
        for (const part of dirs) dir = await dir.getDirectoryHandle(part, { create: true });
        const handle = await dir.getFileHandle(name, { create: true });
        const writable = await handle.createWritable({ keepExistingData: offset > 0 });
        if (offset > 0) {
          await writable.truncate(offset);
          await writable.seek(offset);
        } else {
          await writable.truncate(0);
        }
        const sink: Sink = {
          write: chunk => writable.write(chunk),
          finish: () => writable.close(),
          suspend: () => writable.close(),
          async discard() {
            await writable.abort().catch(() => undefined);
            await dir.removeEntry(name).catch(() => undefined);
          },
        };
        return sink;
      };
    },
  };
}

/** The name a browser download gets: sub-folders become `__` so nothing is lost. */
export function downloadName(path: string): string {
  return path.split('/').filter(Boolean).join('__') || 'file';
}

/** Hand a finished blob to the browser as a download. */
export function saveBlob(blob: Blob, name: string, doc: Document = document): void {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Offer a plain link download (unchecked). */
export function openLink(url: string, name: string, doc: Document = document): void {
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener noreferrer';
  link.target = '_blank';
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Holds each file in memory until it is checked, then saves it with
 * {@link saveBlob}. Partial files stay in memory between a cancel and a resume.
 */
export function browserTarget(save: (blob: Blob, name: string) => void = saveBlob): Target {
  const held = new Map<string, Uint8Array[]>();
  return {
    kind: 'browser',
    canCheck: size => size <= BLOB_LIMIT,
    sinkFor(path) {
      return async (offset) => {
        let chunks = held.get(path) ?? [];
        if (offset === 0) chunks = [];
        else {
          // Keep exactly the first `offset` bytes.
          const kept: Uint8Array[] = [];
          let total = 0;
          for (const chunk of chunks) {
            if (total >= offset) break;
            const take = Math.min(chunk.byteLength, offset - total);
            kept.push(take === chunk.byteLength ? chunk : chunk.subarray(0, take));
            total += take;
          }
          chunks = kept;
        }
        held.set(path, chunks);
        return {
          write(chunk) { chunks.push(chunk.slice()); },
          finish() {
            held.delete(path);
            save(new Blob(chunks as BlobPart[]), downloadName(path));
          },
          discard() { held.delete(path); chunks = []; },
          suspend() { /* kept in `held` for resume */ },
        };
      };
    },
  };
}

/** Ask where to save one file (Chrome, Edge). Null when the browser has no picker. */
export async function pickFile(name: string, win: Window = window): Promise<FileHandleLike | null> {
  const picker = (win as PickerWindow).showSaveFilePicker;
  if (typeof picker !== 'function') return null;
  return picker.call(win, { suggestedName: name });
}

/** Writes one file to a handle from {@link pickFile}. */
export function fileTarget(handle: FileHandleLike): Target {
  return {
    kind: 'folder',
    name: handle.name,
    canCheck: () => true,
    sinkFor() {
      return async (offset) => {
        const writable = await handle.createWritable({ keepExistingData: offset > 0 });
        if (offset > 0) {
          await writable.truncate(offset);
          await writable.seek(offset);
        } else {
          await writable.truncate(0);
        }
        return {
          write: chunk => writable.write(chunk),
          finish: () => writable.close(),
          suspend: () => writable.close(),
          async discard() {
            // A single picked file cannot be removed from here; leave it empty.
            await writable.truncate(0).catch(() => undefined);
            await writable.close().catch(() => undefined);
          },
        };
      };
    },
  };
}
