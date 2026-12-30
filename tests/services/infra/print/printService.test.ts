import { printToFileAsync } from 'expo-print';
import { Platform } from 'react-native';

import { createPrintService, PRINT_CACHE_DIRECTORY } from '@/services/infra/print';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));

const mockPrintToFile = printToFileAsync as jest.Mock;

const PRINTED = { uri: 'file:///cache/Print/1A2B.pdf', numberOfPages: 1 };

const REQUEST = {
  buildHtml: (pageCss: string) => `<style>${pageCss}</style>`,
  marginPoints: 48,
};

describe('createPrintService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockPrintToFile.mockResolvedValue(PRINTED);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('names the folder expo-print writes to', () => {
    expect(PRINT_CACHE_DIRECTORY).toBe('Print');
  });

  it('prints an A4 page on iOS, with the margins in the options only', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    const printed = await createPrintService().printToPdf(REQUEST);

    expect(printed._unsafeUnwrap()).toBe('file:///cache/Print/1A2B.pdf');
    expect(mockPrintToFile.mock.calls).toEqual([
      [
        {
          html: '<style></style>',
          width: 595,
          height: 842,
          textZoom: 100,
          margins: { top: 48, right: 48, bottom: 48, left: 48 },
        },
      ],
    ]);
  });

  it('prints an A4 page on Android, with the margins in the style sheet only', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    const printed = await createPrintService().printToPdf(REQUEST);

    expect(printed._unsafeUnwrap()).toBe('file:///cache/Print/1A2B.pdf');
    expect(mockPrintToFile.mock.calls).toEqual([
      [
        {
          html: '<style>@page { margin: 48pt; }</style>',
          width: 595,
          height: 842,
          textZoom: 100,
        },
      ],
    ]);
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a text', 'PdfSavingException'],
    ['an object without address', { numberOfPages: 1 }],
    ['an address that is not a text', { uri: 12 }],
    ['an empty address', { uri: '' }],
  ])('refuses %s in place of a printed file', async (_label, printed) => {
    mockPrintToFile.mockResolvedValue(printed);

    const result = await createPrintService().printToPdf(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ message: 'The document was not printed' });
  });

  it('turns a refusal of the printer into an error', async () => {
    mockPrintToFile.mockRejectedValue(new Error('no web view'));

    const result = await createPrintService().printToPdf(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ message: 'no web view' });
  });

  it('turns an exception raised before the printing starts into an error', async () => {
    mockPrintToFile.mockImplementation(() => {
      throw 'invalid options';
    });

    const result = await createPrintService().printToPdf(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ message: 'invalid options' });
  });

  it('gives up after 30 seconds on a printer that never answers', async () => {
    jest.useFakeTimers();
    mockPrintToFile.mockReturnValue(new Promise(() => undefined));
    const onSettled = jest.fn();

    const printing = createPrintService().printToPdf(REQUEST);
    printing.then(onSettled, onSettled);
    await jest.advanceTimersByTimeAsync(29_999);
    expect(onSettled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);

    expect((await printing)._unsafeUnwrapErr()).toEqual({
      message: 'Not printed after 30000 ms',
    });
  });

  it('leaves no timer behind once the document is printed', async () => {
    jest.useFakeTimers();

    await createPrintService().printToPdf(REQUEST);

    expect(jest.getTimerCount()).toBe(0);
  });
});
