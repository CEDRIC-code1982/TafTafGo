import { openDemoPage, type DemoPage } from '../../utils/companyDemoPage';

const STORAGE_KEY = 'taftafgo.company-demo';
const CUSTOM_OPTION = 'input[value="CUSTOM"]';
const MAIN_CODE = '#brand-main-code';
const MAIN_PICKER = '#brand-main-picker';
const SECONDARY_CODE = '#brand-secondary-code';
const SECONDARY_PICKER = '#brand-secondary-picker';
const SURFACE_CODE = '#brand-surface-code';
const SURFACE_PICKER = '#brand-surface-picker';
const BUTTON_CODE = '#brand-button-code';
const BUTTON_PICKER = '#brand-button-picker';

/** How long a picked colour must stay before it is stored and announced. */
const PICK_PAUSE_MS = 500;

const openSettings = (storedItems = new Map<string, string>()): DemoPage => {
  const page = openDemoPage({ storedItems });
  page.goTo('#reglages');

  return page;
};

const openCharter = (storedItems?: Map<string, string>): DemoPage => {
  const page = openSettings(storedItems);
  page.click(CUSTOM_OPTION);

  return page;
};

const getStyle = (page: DemoPage, name: string): string | undefined =>
  page.document.documentElement.styleValues.get(name);

const getAccent = (page: DemoPage): string | null =>
  page.document.documentElement.getAttribute('data-accent');

const getValue = (page: DemoPage, selector: string): string => page.find(selector).value;

const readStored = (storedItems: Map<string, string>): unknown =>
  JSON.parse(storedItems.get(STORAGE_KEY) ?? 'null');

describe('colours of the charter in the settings', () => {
  it('come after the four accents, with their fields hidden until they are chosen', () => {
    const page = openSettings();
    const options = page.findAll('input[name="accent"]').map(({ value }) => value);

    expect(options).toEqual(['INDIGO', 'FOREST', 'OCEAN', 'BURGUNDY', 'CUSTOM']);
    expect(page.find('#brand-panel').hidden).toBe(true);

    page.click(CUSTOM_OPTION);

    expect(page.find('#brand-panel').hidden).toBe(false);
    expect(getAccent(page)).toBe('CUSTOM');
    expect(page.getText('#status')).toContain('Couleurs de votre charte appliquées.');
  });

  it('start from the accent that was selected', () => {
    const page = openSettings();
    page.click('input[value="FOREST"]');
    page.click(CUSTOM_OPTION);

    expect(getValue(page, MAIN_CODE)).toBe('#1E6B52');
    expect(getValue(page, MAIN_PICKER)).toBe('#1e6b52');
    expect(getValue(page, SECONDARY_CODE)).toBe('');
    expect(page.find('#remove-secondary').hidden).toBe(true);
    expect(getStyle(page, '--brand-light-primary')).toBe('#1e6b52');
  });

  it('give each field its own name and the text that explains it', () => {
    const page = openCharter();
    const names = page
      .findAll('#brand-panel input')
      .map(({ id }) => page.getText(`label[for="${id}"]`));

    expect(names).toEqual([
      'Nuancier de la couleur principale',
      'Code hexadécimal de la couleur principale',
      'Nuancier de la couleur secondaire',
      'Code hexadécimal de la couleur secondaire',
      'Nuancier du fond des sections',
      'Code hexadécimal du fond des sections',
      'Nuancier du fond des boutons',
      'Code hexadécimal du fond des boutons',
    ]);
    expect(page.findAll('#brand-panel legend').map(({ textContent }) => textContent)).toEqual([
      'Couleur principale',
      'Couleur secondaire (facultative)',
      'Fond des sections (facultatif)',
      'Fond des boutons (facultatif)',
    ]);
    for (const selector of [MAIN_CODE, SECONDARY_CODE, SURFACE_CODE, BUTTON_CODE]) {
      const ids = page.find(selector).getAttribute('aria-describedby')?.split(' ') ?? [];

      expect(ids).toHaveLength(3);
      expect(ids.filter((id) => page.findAll(`#${id}`).length !== 1)).toEqual([]);
    }
  });

  it.each(['#E4002B', 'e4002b', '  #e4002b '])('apply the code %j', (text) => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(MAIN_CODE, text, 'change');

    expect(getValue(page, MAIN_CODE)).toBe('#E4002B');
    expect(getValue(page, MAIN_PICKER)).toBe('#e4002b');
    expect(getStyle(page, '--brand-paper-band')).toBe('#e4002b');
    expect(page.getText('#status')).toContain('Couleur principale appliquée\u00a0: #E4002B.');
    expect(readStored(storedItems)).toMatchObject({
      accent: 'CUSTOM',
      brand: { main: '#e4002b', secondary: null },
    });
  });

  it('refuse an invalid code when the person leaves the field, not before', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(MAIN_CODE, '#e4002b', 'change');
    const storedText = storedItems.get(STORAGE_KEY);
    page.fill(MAIN_CODE, '#e40', 'input');
    page.fill(MAIN_CODE, 'rouge', 'input');

    expect(page.getText('#brand-main-error')).toBe('');

    page.fill(MAIN_CODE, 'rouge', 'change');

    expect(page.getText('#brand-main-error')).toContain('n’est pas un code hexadécimal');
    expect(page.getText('#status')).toBe(page.getText('#brand-main-error'));
    expect(page.find(MAIN_CODE).getAttribute('aria-invalid')).toBe('true');
    expect(getValue(page, MAIN_CODE)).toBe('rouge');
    expect(getStyle(page, '--brand-paper-band')).toBe('#e4002b');
    expect(storedItems.get(STORAGE_KEY)).toBe(storedText);

    page.fill(MAIN_CODE, '#0a5', 'change');

    expect(page.getText('#brand-main-error')).toBe('');
    expect(page.find(MAIN_CODE).getAttribute('aria-invalid')).toBeNull();
    expect(getValue(page, MAIN_CODE)).toBe('#00AA55');
  });

  it('refuse an empty main colour', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, '', 'change');

    expect(page.find(MAIN_CODE).getAttribute('aria-invalid')).toBe('true');
    expect(getStyle(page, '--brand-light-primary')).toBe('#3b37d6');
  });

  it('leave a wrong code alone while the other colour changes', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, 'rouge', 'change');
    page.fill(SECONDARY_CODE, '#ffe600', 'change');

    expect(getValue(page, MAIN_CODE)).toBe('rouge');
    expect(page.find(MAIN_CODE).getAttribute('aria-invalid')).toBe('true');
    expect(page.find(SECONDARY_CODE).getAttribute('aria-invalid')).toBeNull();
  });

  it('preview the picker without storing or announcing, until it is closed', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const storedText = storedItems.get(STORAGE_KEY);
    const announcement = page.getText('#status');
    page.fill(MAIN_PICKER, '#aa0000', 'input');
    page.fill(MAIN_PICKER, '#bb0000', 'input');

    expect(getStyle(page, '--brand-paper-band')).toBe('#bb0000');
    expect(getValue(page, MAIN_CODE)).toBe('#BB0000');
    expect(storedItems.get(STORAGE_KEY)).toBe(storedText);
    expect(page.getText('#status')).toBe(announcement);

    page.fill(MAIN_PICKER, '#bb0000', 'change');
    page.waitMs(PICK_PAUSE_MS);

    expect(readStored(storedItems)).toMatchObject({ brand: { main: '#bb0000' } });
    expect(page.getText('#status')).toContain('#BB0000');
  });

  it('store and announce only the last colour when the picker confirms each movement', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const storedText = storedItems.get(STORAGE_KEY);
    const announcement = page.getText('#status');
    for (const colour of ['#aa0000', '#bb0000', '#cc0000']) {
      page.fill(MAIN_PICKER, colour, 'input');
      page.fill(MAIN_PICKER, colour, 'change');
      page.waitMs(PICK_PAUSE_MS - 1);

      expect(getStyle(page, '--brand-paper-band')).toBe(colour);
      expect(storedItems.get(STORAGE_KEY)).toBe(storedText);
      expect(page.getText('#status')).toBe(announcement);
    }
    page.waitMs(1);

    expect(readStored(storedItems)).toMatchObject({ brand: { main: '#cc0000' } });
    expect(page.getText('#status')).toContain('#CC0000');
  });

  it('take no secondary colour from a picker that is closed without a choice', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const storedText = storedItems.get(STORAGE_KEY);
    const announcement = page.getText('#status');
    page.fill(SECONDARY_PICKER, '#ffe600', 'input');
    page.fill(SECONDARY_PICKER, '#3b37d6', 'change');
    page.waitMs(PICK_PAUSE_MS);

    expect(getValue(page, SECONDARY_CODE)).toBe('');
    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');
    expect(page.find('#remove-secondary').hidden).toBe(true);
    expect(storedItems.get(STORAGE_KEY)).toBe(storedText);
    expect(page.getText('#status')).toBe(announcement);
  });

  it('keep a picked colour when another action follows at once', () => {
    const page = openCharter();
    page.fill(MAIN_PICKER, '#aa0000', 'change');
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    page.fill(MAIN_PICKER, '#bb0000', 'change');
    page.goTo('#invitation');

    expect(getStyle(page, '--brand-paper-accent')).toBe('#bb0000');
    expect(getStyle(page, '--brand-paper-band')).toBe('#ffe600');
  });

  it('forget a picked colour that a reset follows at once', () => {
    const page = openCharter();
    page.fill(MAIN_PICKER, '#aa0000', 'change');
    page.click('#reset-demo');
    page.waitMs(PICK_PAUSE_MS);

    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');
  });

  it.each([
    ['screen', (page: DemoPage) => page.goTo('#invitation')],
    ['accent', (page: DemoPage) => page.click('input[value="FOREST"]')],
  ])('ignore a picker left open after a change of %s', (_name, leave) => {
    const page = openCharter();
    const picker = page.find(MAIN_PICKER);
    leave(page);
    const announcement = page.getText('#status');
    picker.value = '#aa0000';
    picker.dispatch('input');
    picker.dispatch('change');
    page.waitMs(PICK_PAUSE_MS);

    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');
    expect(page.getText('#status')).toBe(announcement);
  });

  it('move nothing under the pointer until its press is over', () => {
    const page = openCharter();
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    const root = page.document.documentElement;
    root.dispatch('pointerdown');
    page.fill(SECONDARY_CODE, 'rouge', 'change');
    page.fill(MAIN_CODE, '#1e6b52', 'change');
    const adjustments = page.getText('#brand-adjustments');

    expect(page.getText('#brand-secondary-error')).toBe('');
    expect(adjustments).not.toContain('#1E6B52');
    expect(getStyle(page, '--brand-paper-accent')).toBe('#1e6b52');

    root.dispatch('pointerup');

    // The click comes after the release, in the same turn.
    expect(page.getText('#brand-secondary-error')).toBe('');

    page.waitMs(0);

    expect(page.getText('#brand-secondary-error')).toContain('n’est pas un code hexadécimal');
    expect(page.getText('#brand-adjustments')).toContain('#1E6B52');
  });

  it('give the focus back when Tab reaches the button that an emptied code removes', () => {
    const page = openCharter();
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    const field = page.find(SECONDARY_CODE);
    const removeButton = page.find('#remove-secondary');
    field.focus();
    field.value = '';
    field.dispatch('change');

    expect(removeButton.hidden).toBe(false);

    removeButton.focus();
    page.waitMs(0);

    expect(removeButton.hidden).toBe(true);
    expect(page.document.activeElement).toBe(field);
  });

  it('forget a preview that was not confirmed when the screen changes', () => {
    const page = openCharter();
    page.fill(MAIN_PICKER, '#aa0000', 'input');
    page.goTo('#invitation');

    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');
  });

  it('keep the same fields and the focus when the page updates', () => {
    const page = openCharter();
    const field = page.find(MAIN_CODE);
    field.focus();
    page.fill(MAIN_CODE, 'ffe600', 'change');
    page.fill(MAIN_CODE, 'rouge', 'change');

    expect(page.find(MAIN_CODE)).toBe(field);
    expect(page.document.activeElement).toBe(field);
  });

  it('give the secondary colour to the band, and take it back', () => {
    const page = openCharter();
    page.fill(SECONDARY_PICKER, '#ffe600', 'change');
    page.waitMs(PICK_PAUSE_MS);

    expect(getValue(page, SECONDARY_CODE)).toBe('#FFE600');
    expect(getStyle(page, '--brand-paper-band')).toBe('#ffe600');
    expect(getStyle(page, '--brand-paper-accent')).toBe('#3b37d6');

    page.click('#remove-secondary');

    expect(getValue(page, SECONDARY_CODE)).toBe('');
    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');
    expect(page.find('#remove-secondary').hidden).toBe(true);
    expect(page.document.activeElement.id).toBe('brand-secondary-code');
    expect(page.getText('#status')).toBe('Couleur secondaire retirée.');
  });

  it('remove the secondary colour when its code is emptied', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    page.fill(SECONDARY_CODE, ' ', 'change');

    expect(readStored(storedItems)).toMatchObject({ brand: { secondary: null } });
    expect(page.getText('#status')).toBe('Couleur secondaire retirée.');
  });

  it('show the chosen colour beside the applied ones when they differ', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, '#ffe600', 'change');
    const lines = page.findAll('#brand-adjustments li');

    expect(lines.map(({ textContent }) => textContent)).toEqual([
      'Choisie\u00a0: #FFE600',
      expect.stringMatching(/^En clair\u00a0: #[0-9A-F]{6}$/),
      expect.stringMatching(/^Sur l’affiche\u00a0: #[0-9A-F]{6}$/),
    ]);
    expect(
      page.findAll('#brand-adjustments .swatch').map((s) => s.styleValues.get('background')),
    ).toEqual([
      '#ffe600',
      getStyle(page, '--brand-light-primary'),
      getStyle(page, '--brand-paper-accent'),
    ]);
    expect(page.getText('#status')).toContain(
      'Une teinte plus claire ou plus foncée remplace cette couleur',
    );
  });

  it('say nothing of the places where the chosen colour is kept', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, '#1e6b52', 'change');

    expect(page.findAll('#brand-adjustments li').map(({ textContent }) => textContent)).toEqual([
      'Choisie\u00a0: #1E6B52',
      expect.stringMatching(/^En sombre\u00a0: #[0-9A-F]{6}$/),
    ]);
    expect(page.getText('#brand-adjustments')).not.toContain('Couleur secondaire');
  });
});

describe('backgrounds of the sections and of the buttons', () => {
  const OPTIONAL_ROLES = [
    {
      role: 'surface',
      colour: '#fff0e0',
      applied: 'Fond des sections appliqué',
      removed: 'Fond des sections retiré.',
    },
    {
      role: 'button',
      colour: '#ffe600',
      applied: 'Fond des boutons appliqué',
      removed: 'Fond des boutons retiré.',
    },
  ];

  /**
   * Runs with a browser that tells its theme, light or dark, and that can change it under an open
   * page: the page itself has no other way to know it.
   */
  const withTheme = (isDark: boolean, check: (setDark: (value: boolean) => void) => void): void => {
    const listeners: (() => void)[] = [];
    const darkThemeQuery = {
      matches: isDark,
      addEventListener: (_type: 'change', listener: () => void) => {
        listeners.push(listener);
      },
    };
    Object.defineProperty(globalThis, 'matchMedia', {
      configurable: true,
      value: (query: string) =>
        query === '(prefers-color-scheme: dark)' ? darkThemeQuery : { matches: false },
    });
    try {
      check((value) => {
        darkThemeQuery.matches = value;
        for (const listener of listeners) {
          listener();
        }
      });
    } finally {
      Reflect.deleteProperty(globalThis, 'matchMedia');
    }
  };

  it('are applied to the page, each to its own variables', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const primary = getStyle(page, '--brand-light-primary');
    page.fill(SURFACE_CODE, '#fff0e0', 'change');
    page.fill(BUTTON_CODE, 'FFE600', 'change');

    expect(getStyle(page, '--brand-light-surface')).toBe('#fff0e0');
    expect(getStyle(page, '--brand-dark-surface')).not.toBe('#1a1a36');
    expect(getStyle(page, '--brand-light-button')).toBe('#ffe600');
    expect(getStyle(page, '--brand-dark-button')).toBe('#ffe600');
    expect(getStyle(page, '--brand-light-on-button')).toBe('#0f0f24');
    expect(getStyle(page, '--brand-light-button-border')).not.toBe('#ffe600');
    expect(getStyle(page, '--brand-dark-button-border')).toBe('#ffe600');
    expect(getStyle(page, '--brand-light-primary')).toBe(primary);
    expect(readStored(storedItems)).toMatchObject({
      brand: { main: '#3b37d6', secondary: null, surface: '#fff0e0', button: '#ffe600' },
    });
  });

  it('keep the usual ones until they are chosen', () => {
    const page = openCharter();

    expect(getStyle(page, '--brand-light-surface')).toBe('#ffffff');
    expect(getStyle(page, '--brand-dark-surface')).toBe('#1a1a36');
    expect(getStyle(page, '--brand-light-button')).toBe(getStyle(page, '--brand-light-primary'));
    expect(getStyle(page, '--brand-dark-button')).toBe(getStyle(page, '--brand-dark-primary'));
  });

  it.each(OPTIONAL_ROLES)('announce, then remove the $role one with its button', (options) => {
    const { role, colour, applied, removed } = options;
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const initialValues = new Map(page.document.documentElement.styleValues);

    expect(page.find(`#remove-${role}`).hidden).toBe(true);

    page.fill(`#brand-${role}-picker`, colour, 'change');
    page.waitMs(PICK_PAUSE_MS);

    expect(page.getText('#status')).toContain(`${applied}\u00a0: ${colour.toUpperCase()}.`);
    expect(getValue(page, `#brand-${role}-code`)).toBe(colour.toUpperCase());
    expect(page.find(`#remove-${role}`).hidden).toBe(false);

    page.click(`#remove-${role}`);

    expect(getValue(page, `#brand-${role}-code`)).toBe('');
    expect(page.find(`#remove-${role}`).hidden).toBe(true);
    expect(page.document.activeElement.id).toBe(`brand-${role}-code`);
    expect(page.getText('#status')).toBe(removed);
    expect(page.document.documentElement.styleValues).toEqual(initialValues);
    expect(readStored(storedItems)).toMatchObject({ brand: { [role]: null } });
  });

  it.each(OPTIONAL_ROLES)('remove the $role one when its code is emptied', (options) => {
    const { role, colour, removed } = options;
    const page = openCharter();
    page.fill(`#brand-${role}-code`, colour, 'change');
    const field = page.find(`#brand-${role}-code`);
    const removeButton = page.find(`#remove-${role}`);
    field.value = '';
    field.dispatch('change');
    removeButton.focus();
    page.waitMs(0);

    expect(page.getText('#status')).toBe(removed);
    expect(removeButton.hidden).toBe(true);
    expect(page.document.activeElement).toBe(field);
  });

  it('refuse a wrong code without touching the other colours', () => {
    const page = openCharter();
    page.fill(SURFACE_CODE, 'orange', 'change');
    page.fill(BUTTON_CODE, '#ffe600', 'change');

    expect(page.getText('#brand-surface-error')).toContain('n’est pas un code hexadécimal');
    expect(page.find(SURFACE_CODE).getAttribute('aria-invalid')).toBe('true');
    expect(page.find(BUTTON_CODE).getAttribute('aria-invalid')).toBeNull();
    expect(getStyle(page, '--brand-light-surface')).toBe('#ffffff');
  });

  it('show in their pickers the colours applied for want of a choice', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, '#1e6b52', 'change');

    expect(getValue(page, SURFACE_PICKER)).toBe('#ffffff');
    expect(getValue(page, BUTTON_PICKER)).toBe('#1e6b52');

    withTheme(true, () => {
      const darkPage = openCharter();
      darkPage.fill(MAIN_CODE, '#1e6b52', 'change');

      expect(getValue(darkPage, SURFACE_PICKER)).toBe('#1a1a36');
      expect(getValue(darkPage, BUTTON_PICKER)).toBe(getStyle(darkPage, '--brand-dark-primary'));
      expect(getValue(darkPage, BUTTON_PICKER)).not.toBe('#1e6b52');
    });
  });

  it('follow in their pickers a theme that changes under the open screen', () => {
    withTheme(false, (setDark) => {
      const storedItems = new Map<string, string>();
      const page = openCharter(storedItems);
      page.fill(MAIN_CODE, '#1e6b52', 'change');
      const storedText = storedItems.get(STORAGE_KEY);
      const announcement = page.getText('#status');
      setDark(true);

      expect(getValue(page, SURFACE_PICKER)).toBe('#1a1a36');
      expect(getValue(page, BUTTON_PICKER)).toBe(getStyle(page, '--brand-dark-button'));
      expect(getValue(page, MAIN_PICKER)).toBe('#1e6b52');

      // Closed on the default of the new theme, a picker still chooses nothing.
      page.fill(SURFACE_PICKER, '#1a1a36', 'change');
      page.waitMs(PICK_PAUSE_MS);

      expect(getValue(page, SURFACE_CODE)).toBe('');
      expect(storedItems.get(STORAGE_KEY)).toBe(storedText);
      expect(page.getText('#status')).toBe(announcement);

      setDark(false);

      expect(getValue(page, SURFACE_PICKER)).toBe('#ffffff');
      expect(getValue(page, BUTTON_PICKER)).toBe('#1e6b52');
    });
  });

  it('keep the choices, even a pending one, when the theme changes', () => {
    withTheme(false, (setDark) => {
      const page = openCharter();
      page.fill(BUTTON_CODE, '#ffe600', 'change');
      page.fill(SURFACE_PICKER, '#fff0e0', 'change');
      setDark(true);

      expect(getValue(page, BUTTON_PICKER)).toBe('#ffe600');
      expect(getValue(page, SURFACE_PICKER)).toBe('#fff0e0');

      page.waitMs(PICK_PAUSE_MS);

      expect(getValue(page, SURFACE_CODE)).toBe('#FFF0E0');
      expect(getStyle(page, '--brand-light-surface')).toBe('#fff0e0');
    });
  });

  it('let the theme change on a screen without pickers', () => {
    withTheme(false, (setDark) => {
      const page = openCharter();
      page.goTo('#invitation');

      expect(() => setDark(true)).not.toThrow();

      page.goTo('#reglages');

      expect(getValue(page, SURFACE_PICKER)).toBe('#1a1a36');
    });
  });

  it.each([SURFACE_PICKER, BUTTON_PICKER])('take nothing from %s closed on its default', (id) => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const storedText = storedItems.get(STORAGE_KEY);
    const initialValues = new Map(page.document.documentElement.styleValues);
    const defaultColour = getValue(page, id);
    page.fill(id, '#ff8800', 'input');

    expect(page.document.documentElement.styleValues).not.toEqual(initialValues);

    page.fill(id, defaultColour, 'change');
    page.waitMs(PICK_PAUSE_MS);

    expect(page.document.documentElement.styleValues).toEqual(initialValues);
    expect(storedItems.get(STORAGE_KEY)).toBe(storedText);
  });

  it('keep a picked one when another picker follows at once', () => {
    const page = openCharter();
    page.fill(SURFACE_PICKER, '#fff0e0', 'change');
    page.fill(BUTTON_PICKER, '#ffe600', 'change');
    page.goTo('#invitation');

    expect(getStyle(page, '--brand-light-surface')).toBe('#fff0e0');
    expect(getStyle(page, '--brand-light-button')).toBe('#ffe600');
  });

  it('name the places where another shade is shown', () => {
    const page = openCharter();
    page.fill(SURFACE_CODE, '#ff8800', 'change');
    page.fill(BUTTON_CODE, '#ffe600', 'change');
    const text = page.getText('#brand-adjustments');

    for (const label of [
      'Sections en clair',
      'Sections en sombre',
      'Contour des boutons pleins en clair',
      'Texte et contour des autres boutons en clair',
    ]) {
      expect(text).toMatch(new RegExp(`${label}\u00a0: #[0-9A-F]{6}`));
    }
    expect(text).not.toContain('undefined');
    expect(page.getText('#status')).toContain('remplace cette couleur');
  });

  it('leave no doubt about the colour that the band of the poster keeps', () => {
    const page = openCharter();
    const getSentence = (): string => page.getText('#brand-adjustments .caption');
    page.fill(SURFACE_CODE, '#ff8800', 'change');

    expect(page.getText('#brand-adjustments')).toContain('Fond des sections');
    expect(getSentence()).toContain('garde la couleur principale exacte.');
    expect(getStyle(page, '--brand-paper-band')).toBe('#3b37d6');

    page.fill(SECONDARY_CODE, '#e4002b', 'change');

    expect(getSentence()).toContain('garde la couleur secondaire exacte.');
    expect(getStyle(page, '--brand-paper-band')).toBe('#e4002b');
  });

  it('survive a reload, and are forgotten by a reset', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(SURFACE_CODE, '#fff0e0', 'change');
    page.fill(BUTTON_CODE, '#ffe600', 'change');
    const reloadedPage = openSettings(storedItems);

    expect(getValue(reloadedPage, SURFACE_CODE)).toBe('#FFF0E0');
    expect(getValue(reloadedPage, BUTTON_CODE)).toBe('#FFE600');
    expect(getStyle(reloadedPage, '--brand-light-surface')).toBe('#fff0e0');

    reloadedPage.click('#reset-demo');
    reloadedPage.click(CUSTOM_OPTION);

    expect(getValue(reloadedPage, SURFACE_CODE)).toBe('');
    expect(getValue(reloadedPage, BUTTON_CODE)).toBe('');
    expect(getStyle(reloadedPage, '--brand-light-surface')).toBe('#ffffff');
  });
});

describe('colours of the charter in the tab', () => {
  it('are kept when the previous version, which had only two of them, stored them', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(MAIN_CODE, '#e4002b', 'change');
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    const state = JSON.parse(storedItems.get(STORAGE_KEY) ?? '{}');
    storedItems.set(
      STORAGE_KEY,
      JSON.stringify({ ...state, brand: { main: '#e4002b', secondary: '#ffe600' } }),
    );
    const reloadedPage = openSettings(storedItems);

    expect(getAccent(reloadedPage)).toBe('CUSTOM');
    expect(getValue(reloadedPage, MAIN_CODE)).toBe('#E4002B');
    expect(getValue(reloadedPage, SECONDARY_CODE)).toBe('#FFE600');
    expect(getValue(reloadedPage, SURFACE_CODE)).toBe('');
    expect(getValue(reloadedPage, BUTTON_CODE)).toBe('');
    expect(reloadedPage.document.documentElement.styleValues).toEqual(
      page.document.documentElement.styleValues,
    );
  });

  it('survive a reload', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    page.fill(MAIN_CODE, '#e4002b', 'change');
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    const reloadedPage = openSettings(storedItems);

    expect(getAccent(reloadedPage)).toBe('CUSTOM');
    expect(reloadedPage.document.documentElement.styleValues).toEqual(
      page.document.documentElement.styleValues,
    );
    expect(reloadedPage.find(CUSTOM_OPTION).checked).toBe(true);
    expect(reloadedPage.find('#brand-panel').hidden).toBe(false);
    expect(getValue(reloadedPage, MAIN_CODE)).toBe('#E4002B');
    expect(getValue(reloadedPage, SECONDARY_CODE)).toBe('#FFE600');
  });

  it('are ignored when the stored ones were tampered with', () => {
    const storedItems = new Map<string, string>();
    openCharter(storedItems);
    const storedText = storedItems.get(STORAGE_KEY) ?? '';
    storedItems.set(STORAGE_KEY, storedText.replace('#3b37d6', 'red;x:y'));
    const page = openSettings(storedItems);

    expect(storedText).toContain('#3b37d6');
    expect(getAccent(page)).toBe('INDIGO');
    expect([...page.document.documentElement.styleValues.values()].join(' ')).toMatch(
      /^#[0-9a-f]{6}( #[0-9a-f]{6}){19}$/,
    );
  });

  it('are found again after another accent', () => {
    const page = openCharter();
    page.fill(MAIN_CODE, '#e4002b', 'change');
    page.click('input[value="OCEAN"]');

    expect(getAccent(page)).toBe('OCEAN');
    expect(page.find('#brand-panel').hidden).toBe(true);
    // The swatch of the option still shows them.
    expect(getStyle(page, '--brand-paper-band')).toBe('#e4002b');

    page.click(CUSTOM_OPTION);

    expect(getValue(page, MAIN_CODE)).toBe('#E4002B');
  });

  it('are forgotten by a reset', () => {
    const storedItems = new Map<string, string>();
    const page = openCharter(storedItems);
    const initialValues = new Map(page.document.documentElement.styleValues);
    page.fill(MAIN_CODE, '#e4002b', 'change');
    page.fill(SECONDARY_CODE, '#ffe600', 'change');
    page.click('#reset-demo');

    expect(getAccent(page)).toBe('INDIGO');
    expect(page.document.documentElement.styleValues).toEqual(initialValues);
    expect(readStored(storedItems)).toMatchObject({ accent: 'INDIGO', brand: null });

    page.click(CUSTOM_OPTION);

    expect(getValue(page, MAIN_CODE)).toBe('#3B37D6');
    expect(getValue(page, SECONDARY_CODE)).toBe('');
  });
});
