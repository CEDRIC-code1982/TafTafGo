import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import { createSharingService } from '@/services/infra/sharing';

jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const mockIsAvailable = isAvailableAsync as jest.Mock;
const mockShare = shareAsync as jest.Mock;

const REQUEST = {
  uri: 'file:///cache/documents/note.pdf',
  mimeType: 'application/pdf',
  uniformType: 'com.adobe.pdf',
  title: 'Share my note',
};

describe('createSharingService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockShare.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([true, false])('tells whether the phone can share a file: %s', async (isAvailable) => {
    mockIsAvailable.mockResolvedValue(isAvailable);

    const result = await createSharingService().isAvailable();

    expect(result._unsafeUnwrap()).toBe(isAvailable);
  });

  it('turns a phone that does not answer into an error', async () => {
    mockIsAvailable.mockRejectedValue(new Error('module missing'));

    const result = await createSharingService().isAvailable();

    expect(result._unsafeUnwrapErr()).toEqual({ message: 'module missing' });
  });

  it('shares the file with its type, as each platform names it', async () => {
    await createSharingService().shareFile(REQUEST);

    expect(mockShare.mock.calls).toEqual([
      [
        'file:///cache/documents/note.pdf',
        { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share my note' },
      ],
    ]);
  });

  it('releases the file on iOS, where the sheet closes once the file is handed over', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    const outcome = await createSharingService().shareFile(REQUEST);

    expect(outcome._unsafeUnwrap()).toEqual({ isFileReleased: true });
  });

  it('keeps the file on Android, where the chosen app may still have to read it', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    const outcome = await createSharingService().shareFile(REQUEST);

    expect(outcome._unsafeUnwrap()).toEqual({ isFileReleased: false });
  });

  it('turns a refused share into an error', async () => {
    mockShare.mockRejectedValue(new Error('another share is in progress'));

    const outcome = await createSharingService().shareFile(REQUEST);

    expect(outcome._unsafeUnwrapErr()).toEqual({ message: 'another share is in progress' });
  });

  it('turns an exception raised before the sheet opens into an error', async () => {
    mockShare.mockImplementation(() => {
      throw 'module missing';
    });

    const outcome = await createSharingService().shareFile(REQUEST);

    expect(outcome._unsafeUnwrapErr()).toEqual({ message: 'module missing' });
  });
});
