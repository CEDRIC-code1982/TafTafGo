import type { ResultAsync } from 'neverthrow';

export interface SharingError {
  /** The text of the error the native module raised. */
  message: string;
}

export interface ShareRequest {
  /** Address of a file of the app, starting with file://. */
  uri: string;
  mimeType: string;
  /** The same type, as iOS names it (Uniform Type Identifier). */
  uniformType: string;
  /** Title of the share sheet, on Android only. */
  title: string;
}

export interface ShareOutcome {
  /**
   * True when nobody reads the file any more, so that it can be deleted. On Android, the app the
   * user chose may still have to read it.
   */
  isFileReleased: boolean;
}

/** Generic share sheet of the phone: knows nothing of what the files hold. */
export interface SharingService {
  isAvailable: () => ResultAsync<boolean, SharingError>;
  /**
   * Shows the share sheet and waits until it is closed. The phone does not tell whether the file
   * was shared or the sheet dismissed.
   */
  shareFile: (request: ShareRequest) => ResultAsync<ShareOutcome, SharingError>;
}
