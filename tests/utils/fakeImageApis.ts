import type { FakeElement } from './fakeDocument';

/** A file the person can choose, with what a browser would find in it. */
export interface FakeImageFile {
  name: string;
  type: string;
  size: number;
  /** Missing: the browser cannot decode the image. */
  dimensions?: { width: number; height: number };
  /** False: the file cannot be read, as when it was moved after the choice. */
  isReadable?: boolean;
  /** Base64 content of the PNG drawn from it. Empty for a canvas that could not be drawn. */
  drawing: string;
}

export interface FakeImageApis {
  FileReader: new () => object;
  Image: new () => object;
  addCanvasMethods: (canvas: FakeElement) => void;
  /** Size of the canvas and of the drawing in it, one entry per image drawn. */
  drawnSizes: string[];
  /** Ends the read of a file, if it was started, then lets the page react. */
  finishRead: (file: FakeImageFile) => Promise<void>;
}

class FakeTarget {
  private readonly listeners: { type: string; listener: () => void }[] = [];

  addEventListener(type: string, listener: () => void): void {
    this.listeners.push({ type, listener });
  }

  protected dispatch(type: string): void {
    for (const { listener } of this.listeners.filter((l) => l.type === type)) {
      listener();
    }
  }
}

/**
 * The browser interfaces that turn a file into a small PNG, without any pixel. A read ends only
 * when the test says so: this is how it plays a slow one.
 */
export const createFakeImageApis = (): FakeImageApis => {
  const readFiles: FakeImageFile[] = [];
  const pendingReads = new Map<FakeImageFile, () => void>();
  const drawnSizes: string[] = [];

  class FakeFileReader extends FakeTarget {
    result: string | null = null;

    readAsDataURL(file: FakeImageFile): void {
      pendingReads.set(file, () => {
        if (file.isReadable === false) {
          this.dispatch('error');

          return;
        }

        this.result = `data:${file.type};base64,${readFiles.push(file) - 1}`;
        this.dispatch('load');
      });
    }
  }

  class FakeImage extends FakeTarget {
    file: FakeImageFile | undefined;

    get naturalWidth(): number {
      return this.file?.dimensions?.width ?? 0;
    }

    get naturalHeight(): number {
      return this.file?.dimensions?.height ?? 0;
    }

    set src(url: string) {
      this.file = readFiles[Number(url.split(',')[1])];
      queueMicrotask(() => this.dispatch(this.file?.dimensions ? 'load' : 'error'));
    }
  }

  const addCanvasMethods = (element: FakeElement): void => {
    let drawing = '';
    const canvas = Object.assign(element, {
      width: 300,
      height: 150,
      getContext: () => ({
        drawImage: (image: FakeImage, x: number, y: number, width: number, height: number) => {
          drawing = image.file?.drawing ?? '';
          drawnSizes.push(`${canvas.width}x${canvas.height}: ${x},${y} ${width}x${height}`);
        },
      }),
      toDataURL: (type: string) => (drawing ? `data:${type};base64,${drawing}` : 'data:,'),
    });
  };

  return {
    FileReader: FakeFileReader,
    Image: FakeImage,
    addCanvasMethods,
    drawnSizes,
    finishRead: async (file) => {
      pendingReads.get(file)?.();
      pendingReads.delete(file);
      // A timer runs after every promise already on its way.
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
};
