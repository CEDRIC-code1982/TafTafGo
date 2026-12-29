import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { usePhoneSettings } from '@/hooks';

describe('usePhoneSettings', () => {
  const openSettings = jest.spyOn(Linking, 'openSettings');

  beforeEach(() => {
    openSettings.mockReset().mockResolvedValue(undefined);
  });

  afterAll(() => {
    openSettings.mockRestore();
  });

  it('opens the settings of the phone on demand only', async () => {
    const { result } = await renderHook(() => usePhoneSettings());
    expect(openSettings).not.toHaveBeenCalled();

    await act(async () => {
      result.current.onOpen();
    });

    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(result.current.hasFailed).toBe(false);
  });

  it('says when the phone could not open them, until the next try', async () => {
    openSettings.mockRejectedValueOnce(new Error('no settings'));
    const { result } = await renderHook(() => usePhoneSettings());

    await act(async () => {
      result.current.onOpen();
    });
    await waitFor(() => expect(result.current.hasFailed).toBe(true));

    await act(async () => {
      result.current.onOpen();
    });

    expect(result.current.hasFailed).toBe(false);
  });
});
