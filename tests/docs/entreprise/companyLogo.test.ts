import { openDemoPage, type DemoPage, type DemoPageOptions } from '../../utils/companyDemoPage';
import type { FakeImageFile } from '../../utils/fakeImageApis';

const STATE_KEY = 'taftafgo.company-demo';
const LOGO_KEY = 'taftafgo.company-demo.logo';

const BLUE_FILE: FakeImageFile = {
  name: 'blue.jpg',
  type: 'image/jpeg',
  size: 40000,
  dimensions: { width: 1600, height: 400 },
  drawing: 'Ymx1ZQ==',
};
const RED_FILE: FakeImageFile = {
  name: 'red.png',
  type: 'image/png',
  size: 3000,
  dimensions: { width: 64, height: 128 },
  drawing: 'cmVk',
};
const BLUE_LOGO = 'data:image/png;base64,Ymx1ZQ==';
const RED_LOGO = 'data:image/png;base64,cmVk';

const openSettings = (options?: DemoPageOptions): DemoPage => {
  const page = openDemoPage(options);
  page.goTo('#reglages');

  return page;
};

const chooseLogo = async (page: DemoPage, file: FakeImageFile): Promise<void> => {
  page.chooseLogo(file);
  await page.finishRead(file);
};

const listLogos = (page: DemoPage, selector: string) =>
  page
    .findAll(`${selector} img`)
    .map((image) => ({ src: image.getAttribute('src'), alt: image.getAttribute('alt') }));

/** Checks the page header, and that the initials and the logo are never both there. */
const expectHeaderLogo = (page: DemoPage, logo: string | null): void => {
  expect(listLogos(page, '.page-header')).toEqual(logo ? [{ src: logo, alt: '' }] : []);
  expect(page.find('#company-initials').hidden).toBe(logo !== null);
  expect(page.find('.page-header .logo-plate').hidden).toBe(logo === null);
  expect(page.getText('.page-header .company-name')).toBe('Société Exemple');
};

const expectError = (page: DemoPage, message: string): void => {
  expect(page.getText('#logo-error')).toContain(message);
  expect(page.getText('#status')).toBe(page.getText('#logo-error'));
  expect(page.find('#logo-file').getAttribute('aria-invalid')).toBe('true');
};

describe('without a logo', () => {
  it('keeps the initials, and offers nothing to remove', () => {
    const page = openSettings();

    expectHeaderLogo(page, null);
    expect(page.findAll('img')).toHaveLength(0);
    expect(page.findAll('#remove-logo')).toHaveLength(0);
    expect(page.find('#preview-company').hidden).toBe(true);

    page.goTo('#invitation');

    expect(page.find('.poster-logo').hidden).toBe(true);
    expect(page.getText('.poster-header')).toBe('Société Exemple');
  });

  it('has a labelled field, described by its help and its error', () => {
    const page = openSettings();
    const field = page.find('#logo-file');

    expect(field.getAttribute('type')).toBe('file');
    expect(field.getAttribute('accept')).toBe('image/png,image/jpeg,image/webp');
    expect(page.getText('label[for="logo-file"]')).toBe('Choisir le logo de l’entreprise');
    expect(field.getAttribute('aria-describedby')).toBe('logo-help logo-error');
    expect(page.getText('#logo-help')).toContain('PNG, JPEG ou WebP, 2\u00a0Mo');
    expect(page.getText('#logo-error')).toBe('');
  });
});

describe('choice of a logo', () => {
  it('shows it in the header, the settings and the poster', async () => {
    const page = openSettings();
    await chooseLogo(page, BLUE_FILE);

    expectHeaderLogo(page, BLUE_LOGO);
    expect(listLogos(page, '.current-logo')).toEqual([
      { src: BLUE_LOGO, alt: 'Logo de Société Exemple' },
    ]);
    expect(page.find('#preview-company').hidden).toBe(false);
    expect(listLogos(page, '#preview-company')).toEqual([{ src: BLUE_LOGO, alt: '' }]);
    expect(page.getText('#status')).toBe(
      'Logo appliqué à l’en-tête, à l’affiche et au bilan annuel.',
    );
    expect(page.document.activeElement.id).toBe('logo-file');

    page.goTo('#invitation');

    expect(listLogos(page, '.poster-header')).toEqual([{ src: BLUE_LOGO, alt: '' }]);

    page.click('#renew-code');
    page.click('#confirmation-accept');

    expect(listLogos(page, '.poster-header')).toEqual([{ src: BLUE_LOGO, alt: '' }]);
  });

  it('shows it on the yearly report, also once the sheet is drawn again', async () => {
    const page = openSettings();
    await chooseLogo(page, BLUE_FILE);
    page.goTo('#bilan');

    expect(listLogos(page, '.report-header')).toEqual([{ src: BLUE_LOGO, alt: '' }]);

    page.fill('#headcount', '240', 'change');

    expect(listLogos(page, '.report-header')).toEqual([{ src: BLUE_LOGO, alt: '' }]);
  });

  it('draws it in a canvas of its reduced size', async () => {
    const page = openSettings();
    await chooseLogo(page, BLUE_FILE);
    await chooseLogo(page, RED_FILE);

    expect(page.drawnSizes).toEqual(['320x80: 0,0 320x80', '64x128: 0,0 64x128']);
    expectHeaderLogo(page, RED_LOGO);
  });

  it('applies it on the screen opened during the read, and leaves the focus alone', async () => {
    const page = openSettings();
    page.chooseLogo(BLUE_FILE);
    page.goTo('#invitation');
    await page.finishRead(BLUE_FILE);

    expectHeaderLogo(page, BLUE_LOGO);
    expect(listLogos(page, '.poster-header')).toEqual([{ src: BLUE_LOGO, alt: '' }]);
    expect(page.document.activeElement.id).toBe('screen-title');
  });

  it('keeps the focus on the removal button reached during the read of another logo', async () => {
    const page = openSettings();
    await chooseLogo(page, RED_FILE);
    page.chooseLogo(BLUE_FILE);
    page.find('#remove-logo').focus();
    await page.finishRead(BLUE_FILE);

    expectHeaderLogo(page, BLUE_LOGO);
    expect(page.document.activeElement.id).toBe('remove-logo');
  });
});

describe('refused logo', () => {
  it.each<[string, Partial<FakeImageFile>, string]>([
    ['an SVG', { type: 'image/svg+xml' }, 'PNG, JPEG ou WebP'],
    ['a file over 2 MB', { size: 2 * 1024 * 1024 + 1 }, 'dépasse 2\u00a0Mo'],
    ['a file that cannot be read', { isReadable: false }, 'illisible'],
    ['an image that cannot be decoded', { dimensions: undefined }, 'illisible'],
    ['a huge image', { dimensions: { width: 30000, height: 30 } }, '5\u00a0000 pixels'],
    ['a canvas that gives nothing', { drawing: '' }, 'illisible'],
  ])('explains why it refuses %s, and keeps the previous logo', async (_case, change, message) => {
    const storedItems = new Map<string, string>();
    const page = openSettings({ storedItems });
    await chooseLogo(page, BLUE_FILE);
    await chooseLogo(page, { ...RED_FILE, ...change });

    expectError(page, message);
    expectHeaderLogo(page, BLUE_LOGO);
    expect(storedItems.get(LOGO_KEY)).toBe(BLUE_LOGO);
    expect(page.document.activeElement.id).toBe('logo-file');
  });

  it('never draws a huge image', async () => {
    const page = openSettings();
    await chooseLogo(page, { ...RED_FILE, dimensions: { width: 30000, height: 30000 } });

    expect(page.drawnSizes).toEqual([]);
  });

  it('takes the same file again once it can be read, and clears the error', async () => {
    const file = { ...BLUE_FILE, isReadable: false };
    const page = openSettings();
    await chooseLogo(page, file);

    expectError(page, 'illisible');

    file.isReadable = true;
    await chooseLogo(page, file);

    expectHeaderLogo(page, BLUE_LOGO);
    expect(page.getText('#logo-error')).toBe('');
    expect(page.find('#logo-file').getAttribute('aria-invalid')).toBeNull();
  });
});

describe('removal of the logo', () => {
  it('brings the initials back and moves the focus to the field', async () => {
    const storedItems = new Map<string, string>();
    const page = openSettings({ storedItems });
    await chooseLogo(page, BLUE_FILE);
    page.click('#remove-logo');

    expectHeaderLogo(page, null);
    expect(page.findAll('img')).toHaveLength(0);
    expect(page.findAll('#remove-logo')).toHaveLength(0);
    expect(page.find('#preview-company').hidden).toBe(true);
    expect(page.document.activeElement.id).toBe('logo-file');
    expect(page.getText('#status')).toBe('Logo retiré.');
    expect(storedItems.has(LOGO_KEY)).toBe(false);
  });

  it('lets the same file be chosen again', async () => {
    const page = openSettings();
    await chooseLogo(page, BLUE_FILE);
    page.click('#remove-logo');
    await chooseLogo(page, BLUE_FILE);

    expectHeaderLogo(page, BLUE_LOGO);
  });

  it('comes with the reset of the demo', async () => {
    const storedItems = new Map<string, string>();
    const page = openSettings({ storedItems });
    await chooseLogo(page, BLUE_FILE);
    page.click('#reset-demo');

    expectHeaderLogo(page, null);
    expect(page.findAll('#remove-logo')).toHaveLength(0);
    expect(storedItems.has(LOGO_KEY)).toBe(false);
  });
});

describe('read that ends too late', () => {
  it('does not replace a newer choice', async () => {
    const page = openSettings();
    page.chooseLogo(BLUE_FILE);
    await chooseLogo(page, RED_FILE);
    await page.finishRead(BLUE_FILE);

    expectHeaderLogo(page, RED_LOGO);
  });

  it('does not hide the error of a newer choice', async () => {
    const page = openSettings();
    page.chooseLogo(BLUE_FILE);
    await chooseLogo(page, { ...RED_FILE, type: 'image/svg+xml' });
    await page.finishRead(BLUE_FILE);

    expectHeaderLogo(page, null);
    expectError(page, 'PNG, JPEG ou WebP');
  });

  it.each(['#remove-logo', '#reset-demo'])('does not undo %s', async (button) => {
    const storedItems = new Map<string, string>();
    const page = openSettings({ storedItems });
    await chooseLogo(page, RED_FILE);
    page.chooseLogo(BLUE_FILE);
    page.click(button);
    await page.finishRead(BLUE_FILE);

    expectHeaderLogo(page, null);
    expect(storedItems.has(LOGO_KEY)).toBe(false);
  });

  it('does not show its error after a removal', async () => {
    const file = { ...BLUE_FILE, isReadable: false };
    const page = openSettings();
    await chooseLogo(page, RED_FILE);
    page.chooseLogo(file);
    page.click('#remove-logo');
    await page.finishRead(file);

    expect(page.getText('#logo-error')).toBe('');
    expect(page.getText('#status')).toBe('Logo retiré.');
  });
});

describe('logo kept in the tab', () => {
  it('is found again after a reload, apart from the state', async () => {
    const storedItems = new Map<string, string>();
    const page = openSettings({ storedItems });
    page.click('input[value="FOREST"]');
    await chooseLogo(page, BLUE_FILE);

    expect([...storedItems.keys()].sort()).toEqual([STATE_KEY, LOGO_KEY]);
    expect(storedItems.get(STATE_KEY)).not.toContain('image');

    const reloadedPage = openDemoPage({ storedItems });

    expectHeaderLogo(reloadedPage, BLUE_LOGO);

    reloadedPage.goTo('#reglages');

    expect(reloadedPage.findAll('#remove-logo')).toHaveLength(1);
  });

  it.each(['', '{}', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,a"b'])(
    'is ignored when the storage holds %j, and the rest is kept',
    (storedLogo) => {
      const storedItems = new Map<string, string>();
      openSettings({ storedItems }).click('input[value="FOREST"]');
      storedItems.set(LOGO_KEY, storedLogo);
      const page = openDemoPage({ storedItems });

      expectHeaderLogo(page, null);
      expect(page.document.documentElement.getAttribute('data-accent')).toBe('FOREST');
    },
  );

  it('works in a full storage, and does not bring an older logo back after a reload', async () => {
    const storedItems = new Map([[LOGO_KEY, RED_LOGO]]);
    const page = openSettings({ storedItems, storageLimit: 10 });

    expectHeaderLogo(page, RED_LOGO);

    await chooseLogo(page, BLUE_FILE);

    expectHeaderLogo(page, BLUE_LOGO);
    expect(page.getText('#logo-error')).toBe('');
    expectHeaderLogo(openDemoPage({ storedItems }), null);
  });
});
