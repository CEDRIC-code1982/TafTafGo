import { printToFileAsync } from 'expo-print';
import { err, ok, ResultAsync, type Result } from 'neverthrow';
import { Platform } from 'react-native';

import type { PrintError, PrintService } from './types';

/** Folder of the cache where expo-print writes its files, on both platforms. */
export const PRINT_CACHE_DIRECTORY = 'Print';

// A4 in points. The default of the module is US Letter.
const A4_WIDTH = 595;
const A4_HEIGHT = 842;

// The size of the text set in the accessibility settings must not change the document.
const NORMAL_TEXT_ZOOM = 100;

/** Far more than a document of a few pages takes. */
const MAX_PRINT_DURATION_MS = 30_000;

/**
 * Rejects when the printer has not answered in time. iOS never does when it stops the process
 * that draws the document, for lack of memory: the caller would wait for ever.
 */
const settleInTime = (printing: Promise<unknown>): Promise<unknown> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Not printed after ${MAX_PRINT_DURATION_MS} ms`)),
      MAX_PRINT_DURATION_MS,
    );
  });

  return Promise.race([printing, deadline]).finally(() => clearTimeout(timer));
};

const toPrintError = (cause: unknown): PrintError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

/**
 * The address of the printed file. iOS may resolve with something else than a file when the
 * document could not be drawn.
 */
const readFileUri = (printed: unknown): Result<string, PrintError> => {
  if (
    typeof printed === 'object' &&
    printed !== null &&
    'uri' in printed &&
    typeof printed.uri === 'string' &&
    printed.uri !== ''
  ) {
    return ok(printed.uri);
  }

  return err({ message: 'The document was not printed' });
};

/** Implements the PDF printer with expo-print, the only file of the app that imports it. */
export const createPrintService = (): PrintService => {
  // iOS takes the margins from the options, Android from the @page rule: each one gets them from
  // one place only, so that they never add up.
  const print = (html: string, marginPoints: number): Promise<unknown> => {
    const options = { html, width: A4_WIDTH, height: A4_HEIGHT, textZoom: NORMAL_TEXT_ZOOM };
    if (Platform.OS !== 'ios') {
      return printToFileAsync(options);
    }

    return printToFileAsync({
      ...options,
      margins: {
        top: marginPoints,
        right: marginPoints,
        bottom: marginPoints,
        left: marginPoints,
      },
    });
  };

  // The printer may refuse: no exception leaves this service, not even one thrown before the
  // promise exists. A build without the native module is another matter: importing expo-print
  // throws there, so the app needs a build made with it.
  const printToPdf: PrintService['printToPdf'] = ({ buildHtml, marginPoints }) => {
    const pageCss = Platform.OS === 'ios' ? '' : `@page { margin: ${marginPoints}pt; }`;

    return ResultAsync.fromPromise(
      settleInTime(Promise.resolve().then(() => print(buildHtml(pageCss), marginPoints))),
      toPrintError,
    ).andThen(readFileUri);
  };

  return { printToPdf };
};
