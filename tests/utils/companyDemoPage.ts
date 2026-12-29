import { readDemoFile } from './companyDemo';
import { FakeDocument, type FakeElement } from './fakeDocument';

export interface DemoPageOptions {
  /** False for an older browser, which has no showModal(). */
  hasDialog?: boolean;
  /** Answer to window.confirm(), the fallback of such a browser. */
  confirmAnswer?: boolean;
  /** What the tab keeps. Pass the same map again to reload the page; without it, storage throws. */
  storedItems?: Map<string, string>;
}

export interface DemoPage {
  document: FakeDocument;
  /** Questions asked through window.confirm(). */
  confirmQuestions: string[];
  /** Lets time pass, for the pause that follows an answer. */
  waitMs: (duration: number) => void;
  find: (selector: string) => FakeElement;
  findAll: (selector: string) => FakeElement[];
  getText: (selector: string) => string;
  click: (selector: string) => void;
  /** Types in a field, or chooses an option. */
  fill: (selector: string, value: string, eventName: 'input' | 'change') => void;
  goTo: (hash: string) => void;
}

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
}: DemoPageOptions = {}): DemoPage => {
  const document = new FakeDocument(readDemoFile('index.html'));
  const confirmQuestions: string[] = [];
  const navigationListeners: (() => void)[] = [];
  let now = 0;
  if (hasDialog) {
    addDialogMethods(document.getFirst('dialog'));
  }

  const window = {
    location: { hash: '' },
    performance: { now: () => now },
    get sessionStorage() {
      if (!storedItems) {
        throw new Error('Storage denied');
      }

      return {
        getItem: (key: string) => storedItems.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storedItems.set(key, value);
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
    },
    find: (selector) => document.getFirst(selector),
    findAll: (selector) => document.querySelectorAll(selector),
    getText: (selector) => document.getFirst(selector).textContent,
    click: (selector) => document.getFirst(selector).click(),
    fill: (selector, value, eventName) => {
      const field = document.getFirst(selector);
      field.value = value;
      field.dispatch(eventName);
    },
    goTo: (hash) => {
      window.location.hash = hash;
      for (const listener of navigationListeners) {
        listener();
      }
    },
  };
};
