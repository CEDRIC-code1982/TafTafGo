/**
 * A small document for the scripts of docs/entreprise: only what they call, without layout, style
 * or event bubbling. It reads HTML as Prettier writes it (closed tags, quoted attributes).
 */
type Child = FakeElement | string;

type Listener = (event: { preventDefault: () => void }) => void;

const FOCUSABLE_TAGS = ['a', 'button', 'input', 'select', 'summary'];
const VOID_TAGS = ['img', 'input', 'link', 'meta'];

interface AttributeTest {
  name: string;
  /** Undefined: the attribute only has to be there. */
  value: string | undefined;
}

/** One part of a selector, such as `li`, `#members`, `.bar` or `[data-action="remove"]`. */
interface SelectorStep {
  tagName: string | undefined;
  classNames: string[];
  attributes: AttributeTest[];
}

const parseStep = (text: string): SelectorStep => {
  const [tagName] = /^[a-z][a-z0-9]*/.exec(text) ?? [];
  const classNames = [...text.matchAll(/\.([\w-]+)/g)].map(([, name = '']) => name);
  const ids = [...text.matchAll(/#([\w-]+)/g)].map(([, value]) => ({ name: 'id', value }));
  const attributes = [...text.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].map(
    ([, name = '', value]) => ({ name, value }),
  );

  return { tagName, classNames, attributes: [...ids, ...attributes] };
};

export class FakeElement {
  parent: FakeElement | null = null;
  children: Child[] = [];
  checked = false;
  selected = false;
  hidden = false;
  open = false;
  returnValue = '';
  /** Set by the page on its dialog, unless it plays an older browser. */
  showModal: (() => void) | undefined;
  close: ((returnValue?: string) => void) | undefined;
  /** What the scripts wrote in the style attribute, by property name. */
  readonly styleValues = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string) => {
      this.styleValues.set(name, value);
    },
  };
  private readonly attributes = new Map<string, string>();
  private readonly listeners: { type: string; listener: Listener }[] = [];
  private typedValue: string | null = null;

  constructor(
    readonly tagName: string,
    private readonly onFocus: (element: FakeElement) => void,
  ) {}

  get id(): string {
    return this.getAttribute('id') ?? '';
  }

  get textContent(): string {
    return this.children
      .map((child) => (typeof child === 'string' ? child : child.textContent))
      .join('');
  }

  set textContent(text: string) {
    this.replaceChildren(text);
  }

  get value(): string {
    if (this.tagName === 'select') {
      return (
        this.querySelectorAll('option')
          .find(({ selected }) => selected)
          ?.getAttribute('value') ?? ''
      );
    }

    return this.typedValue ?? this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.typedValue = value;
    for (const option of this.querySelectorAll('option')) {
      option.selected = option.getAttribute('value') === value;
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  append(...children: Child[]): void {
    for (const child of children) {
      if (typeof child !== 'string') {
        child.parent = this;
      }
      this.children.push(child);
    }
  }

  replaceChildren(...children: Child[]): void {
    for (const child of this.children) {
      if (typeof child !== 'string') {
        child.parent = null;
      }
    }
    this.children = [];
    this.append(...children);
  }

  addEventListener(type: string, listener: Listener): void {
    this.listeners.push({ type, listener });
  }

  dispatch(type: string): void {
    for (const { listener } of this.listeners.filter((l) => l.type === type)) {
      listener({ preventDefault: () => undefined });
    }
  }

  click(): void {
    if (this.getAttribute('type') === 'radio') {
      this.checked = true;
      this.dispatch('change');
    } else {
      this.dispatch('click');
    }
  }

  /** As in a browser, an element that cannot take the focus leaves it where it is. */
  focus(): void {
    if (FOCUSABLE_TAGS.includes(this.tagName) || this.getAttribute('tabindex') !== null) {
      this.onFocus(this);
    }
  }

  select(): void {}

  matches({ tagName, classNames, attributes }: SelectorStep): boolean {
    const ownClassNames = (this.getAttribute('class') ?? '').split(' ');

    return (
      (tagName === undefined || tagName === this.tagName) &&
      classNames.every((name) => ownClassNames.includes(name)) &&
      attributes.every(({ name, value }) => {
        const ownValue = this.getAttribute(name);

        return value === undefined ? ownValue !== null : ownValue === value;
      })
    );
  }

  /** Knows tags, ids, classes, attributes and the descendant space, nothing else. */
  querySelectorAll(selector: string): FakeElement[] {
    const steps = selector.split(' ').map(parseStep);

    return this.listDescendants().filter((element) => element.matchesPath(steps));
  }

  private matchesPath(steps: SelectorStep[]): boolean {
    const [lastStep, ...outerSteps] = [...steps].reverse();
    if (!lastStep || !this.matches(lastStep)) {
      return false;
    }

    let ancestor = this.parent;
    for (const step of outerSteps) {
      while (ancestor && !ancestor.matches(step)) {
        ancestor = ancestor.parent;
      }
      if (!ancestor) {
        return false;
      }
      ancestor = ancestor.parent;
    }

    return true;
  }

  private listDescendants(): FakeElement[] {
    return this.children.flatMap((child) =>
      typeof child === 'string' ? [] : [child, ...child.listDescendants()],
    );
  }
}

export class FakeDocument {
  title = '';
  private readonly root: FakeElement;
  private focused: FakeElement | null = null;

  constructor(html: string) {
    this.root = this.createElement('#document');
    this.parse(html);
  }

  get documentElement(): FakeElement {
    return this.getFirst('html');
  }

  get body(): FakeElement {
    return this.getFirst('body');
  }

  /** A removed element loses the focus, which goes back to the body. */
  get activeElement(): FakeElement {
    let top = this.focused;
    while (top?.parent) {
      top = top.parent;
    }

    return this.focused && top === this.root ? this.focused : this.body;
  }

  createElement(tagName: string): FakeElement {
    return new FakeElement(tagName, (element) => {
      this.focused = element;
    });
  }

  querySelectorAll(selector: string): FakeElement[] {
    return this.root.querySelectorAll(selector);
  }

  getElementById(id: string): FakeElement | null {
    return this.querySelectorAll(`#${id}`)[0] ?? null;
  }

  getFirst(selector: string): FakeElement {
    const [element] = this.querySelectorAll(selector);
    if (!element) {
      throw new Error(`Nothing matches ${selector}`);
    }

    return element;
  }

  private parse(html: string): void {
    let current = this.root;
    const tokens = html
      .replace(/<!--[\s\S]*?-->|<!doctype[^>]*>/gi, '')
      .matchAll(/<(\/?)([a-z][a-z0-9]*)([^>]*)>|[^<]+/g);
    for (const [text, slash, tagName, attributes = ''] of tokens) {
      if (tagName === undefined) {
        current.append(text);
      } else if (slash) {
        current = current.parent ?? this.root;
      } else {
        const element = this.createElement(tagName);
        for (const [, name = '', value = ''] of attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
          element.setAttribute(name, value);
        }
        current.append(element);
        current = VOID_TAGS.includes(tagName) ? current : element;
      }
    }
  }
}
