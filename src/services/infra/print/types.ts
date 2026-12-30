import type { ResultAsync } from 'neverthrow';

export interface PrintError {
  /** The text of the error the native module raised. */
  message: string;
}

export interface PrintRequest {
  /**
   * Builds the document. Its style sheet must hold the given rules, which set the margins on a
   * phone that reads them there, and are empty on the others.
   */
  buildHtml: (pageCss: string) => string;
  /** Margin on the four sides of every page, in points (1/72 inch). */
  marginPoints: number;
}

/** Generic PDF printer of the phone: knows nothing of what the documents say. */
export interface PrintService {
  /**
   * Prints an A4 document to a new PDF file and gives its address. The file stays in the
   * PRINT_CACHE_DIRECTORY folder of the cache: the caller moves it or deletes it.
   */
  printToPdf: (request: PrintRequest) => ResultAsync<string, PrintError>;
}
