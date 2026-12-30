import { createFileSystemService } from '@/services/infra/fileSystem';

const CACHE_URI = 'file:///cache';
const PRINTED_URI = `${CACHE_URI}/Print/1A2B.pdf`;

// The disk of the phone: the folders and the files it holds, by address. The fake module below
// behaves like the native one: it throws on what is missing or already there.
const mockDirectories = new Set<string>();
const mockFiles = new Set<string>();
const mockDeleteDirectory = jest.fn((uri: string) => {
  if (!mockDirectories.delete(uri)) {
    throw new Error(`No folder at ${uri}`);
  }
  for (const file of [...mockFiles]) {
    if (file.startsWith(`${uri}/`)) {
      mockFiles.delete(file);
    }
  }
});

jest.mock('expo-file-system', () => {
  const toUri = (parts: (string | { uri: string })[]): string =>
    parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');

  class Directory {
    uri: string;

    constructor(...parts: (string | { uri: string })[]) {
      this.uri = toUri(parts);
    }

    get exists(): boolean {
      return mockDirectories.has(this.uri);
    }

    create(options: { idempotent?: boolean } = {}): void {
      if (this.exists && options.idempotent !== true) {
        throw new Error(`Folder already at ${this.uri}`);
      }
      mockDirectories.add(this.uri);
    }

    delete(): void {
      mockDeleteDirectory(this.uri);
    }
  }

  class File {
    uri: string;

    constructor(...parts: (string | { uri: string })[]) {
      this.uri = toUri(parts);
    }

    move(destination: File, options: { overwrite?: boolean } = {}): Promise<void> {
      const parent = destination.uri.slice(0, destination.uri.lastIndexOf('/'));
      if (!mockFiles.has(this.uri)) {
        return Promise.reject(new Error(`No file at ${this.uri}`));
      }
      if (!mockDirectories.has(parent)) {
        return Promise.reject(new Error(`No folder at ${parent}`));
      }
      if (mockFiles.has(destination.uri) && options.overwrite !== true) {
        return Promise.reject(new Error(`File already at ${destination.uri}`));
      }
      mockFiles.delete(this.uri);
      mockFiles.add(destination.uri);

      return Promise.resolve();
    }
  }

  return { Directory, File, Paths: { cache: { uri: 'file:///cache' } } };
});

const MOVE = { uri: PRINTED_URI, directoryName: 'documents', fileName: 'note.pdf' };

describe('createFileSystemService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDirectories.clear();
    mockFiles.clear();
    mockDirectories.add(`${CACHE_URI}/Print`);
    mockFiles.add(PRINTED_URI);
  });

  describe('moveToCache', () => {
    it('moves the file into a folder it creates, and gives its new address', async () => {
      const moved = await createFileSystemService().moveToCache(MOVE);

      expect(moved._unsafeUnwrap()).toBe('file:///cache/documents/note.pdf');
      expect([...mockFiles]).toEqual(['file:///cache/documents/note.pdf']);
    });

    it('replaces the file that already has this name', async () => {
      mockDirectories.add(`${CACHE_URI}/documents`);
      mockFiles.add(`${CACHE_URI}/documents/note.pdf`);

      const moved = await createFileSystemService().moveToCache(MOVE);

      expect(moved._unsafeUnwrap()).toBe('file:///cache/documents/note.pdf');
      expect([...mockFiles]).toEqual(['file:///cache/documents/note.pdf']);
    });

    it('turns a file that cannot be moved into an error', async () => {
      mockFiles.clear();

      const moved = await createFileSystemService().moveToCache(MOVE);

      expect(moved._unsafeUnwrapErr()).toEqual({ message: `No file at ${PRINTED_URI}` });
    });
  });

  describe('deleteCacheDirectory', () => {
    it('deletes the folder with its files, and nothing else', async () => {
      mockDirectories.add(`${CACHE_URI}/images`);
      mockFiles.add(`${CACHE_URI}/images/logo.png`);

      const deleted = await createFileSystemService().deleteCacheDirectory('Print');

      expect(deleted.isOk()).toBe(true);
      expect([...mockDirectories]).toEqual(['file:///cache/images']);
      expect([...mockFiles]).toEqual(['file:///cache/images/logo.png']);
    });

    it('succeeds without a folder, asking the phone to delete nothing', async () => {
      const deleted = await createFileSystemService().deleteCacheDirectory('documents');

      expect(deleted.isOk()).toBe(true);
      expect(mockDeleteDirectory).not.toHaveBeenCalled();
    });

    it('turns a folder that cannot be deleted into an error', async () => {
      mockDeleteDirectory.mockImplementationOnce(() => {
        throw 'access refused';
      });

      const deleted = await createFileSystemService().deleteCacheDirectory('Print');

      expect(deleted._unsafeUnwrapErr()).toEqual({ message: 'access refused' });
    });
  });
});
