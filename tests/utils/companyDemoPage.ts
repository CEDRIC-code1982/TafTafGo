import { readDemoFile } from './companyDemo';
import { FakeDocument, type FakeElement } from './fakeDocument';
import { createFakeImageApis, type FakeImageFile } from './fakeImageApis';

export interface DemoPageOptions {
  /** False for an older browser, which has no showModal(). */
  hasDialog?: boolean;
  /** Answer to window.confirm(), the fallback of such a browser. */
  confirmAnswer?: boolean;
  /** What the tab keeps. Pass the same map again to reload the page; without it, storage throws. */
  storedItems?: Map<string, string>;
  /** Longest text the storage takes: beyond it, writing throws as a full storage does. */
  storageLimit?: number;
}

export interface DemoPage {
  document: FakeDocument;
  /** Questions asked through window.confirm(). */
  confirmQuestions: string[];
  /** Lets time pass and runs the timers that are due. A click or a filled field runs them too. */
  waitMs: (duration: number) => void;
  find: (selector: string) => FakeElement;
  findAll: (selector: string) => FakeElement[];
  getText: (selector: string) => string;
  click: (selector: string) => void;
  /** Types in a field, or chooses an option. */
  fill: (selector: string, value: string, eventName: 'input' | 'change') => void;
  goTo: (hash: string) => void;
  /** Chooses a file in the logo field. Its read, if any, goes on until finishRead(). */
  chooseLogo: (file: FakeImageFile) => void;
  finishRead: (file: FakeImageFile) => Promise<void>;
  drawnSizes: string[];
}

/** As in a browser: emptying the field drops its file, and the same file again changes nothing. */
const chooseFile = (field: FakeElement, file: FakeImageFile): void => {
  if (field.value === file.name) {
    return;
  }

  field.value = file.name;
  Object.defineProperty(field, 'files', {
    configurable: true,
    get: () => (field.value === '' ? [] : [file]),
  });
  field.dispatch('change');
};

const addDialogMethods = (dialog: FakeElement): void => {
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = (returnValue) => {
    dialog.open = false;
    dialog.returnValue = returnValue ?? dialog.returnValue;
    dialog.dispatch('close');
  };
};

/**
 * Opens index.html and runs its scripts in their order, on a document that draws nothing: these
 * tests read what is in the page, not how it looks. By default the storage throws, as it can on a
 * page opened from disk.
 */
export const openDemoPage = ({
  hasDialog = true,
  confirmAnswer = false,
  storedItems,
  storageLimit = Infinity,
}: DemoPageOptions = {}): DemoPage => {
  const document = new FakeDocument(readDemoFile('index.html'));
  const imageApis = createFakeImageApis();
  const createElement = document.createElement.bind(document);
  document.createElement = (tagName) => {
    const element = createElement(tagName);
    if (tagName === 'canvas') {
      imageApis.addCanvasMethods(element);
    }

    return element;
  };
  const confirmQuestions: string[] = [];
  const navigationListeners: (() => void)[] = [];
  let now = 0;
  let timerCount = 0;
  const timers = new Map<number, { time: number; callback: () => void }>();
  /** Those that a timer starts and that are due already run in the same call. */
  const runDueTimers = (): void => {
    for (const [id, { time, callback }] of timers) {
      if (time <= now) {
        timers.delete(id);
        callback();
      }
    }
  };
  if (hasDialog) {
    addDialogMethods(document.getFirst('dialog'));
  }

  const window = {
    location: { hash: '' },
    performance: { now: () => now },
    setTimeout: (callback: () => void, delay: number) => {
      timerCount += 1;
      timers.set(timerCount, { time: now + delay, callback });

      return timerCount;
    },
    clearTimeout: (id: number) => {
      timers.delete(id);
    },
    FileReader: imageApis.FileReader,
    Image: imageApis.Image,
    get sessionStorage() {
      if (!storedItems) {
        throw new Error('Storage denied');
      }

      return {
        getItem: (key: string) => storedItems.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (value.length > storageLimit) {
            throw new Error('Quota exceeded');
          }
          storedItems.set(key, value);
        },
        removeItem: (key: string) => {
          storedItems.delete(key);
        },
      };
    },
    addEventListener: (_type: 'hashchange', listener: () => void) => {
      navigationListeners.push(listener);
    },
    confirm: (question: string) => {
      confirmQuestions.push(question);

      return confirmAnswer;
    },
  };
  for (const script of document.querySelectorAll('script')) {
    const source = readDemoFile(script.getAttribute('src') ?? '');
    new Function('document', 'window', source)(document, window);
  }

  return {
    document,
    confirmQuestions,
    waitMs: (duration) => {
      now += duration;
      runDueTimers();
    },
    find: (selector) => document.getFirst(selector),
    findAll: (selector) => document.querySelectorAll(selector),
    getText: (selector) => document.getFirst(selector).textContent,
    click: (selector) => {
      document.getFirst(selector).click();
      runDueTimers();
    },
    fill: (selector, value, eventName) => {
      const field = document.getFirst(selector);
      field.value = value;
      field.dispatch(eventName);
      runDueTimers();
    },
    goTo: (hash) => {
      window.location.hash = hash;
      for (const listener of navigationListeners) {
        listener();
      }
    },
    chooseLogo: (file) => chooseFile(document.getFirst('#logo-file'), file),
    finishRead: imageApis.finishRead,
    drawnSizes: imageApis.drawnSizes,
  };
};
