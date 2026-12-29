import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { useWebPage } from '@/hooks';

const PAGE_URL = 'https://example.com/page.html';

describe('useWebPage', () => {
  const openURL = jest.spyOn(Linking, 'openURL');

  beforeEach(() => {
    openURL.mockReset().mockResolvedValue(undefined);
  });

  afterAll(() => {
    openURL.mockRestore();
  });

  it('opens nothing by itself', async () => {
    const { result } = await renderHook(() => useWebPage(PAGE_URL));

    expect(openURL).not.toHaveBeenCalled();
    expect(result.current.hasFailed).toBe(false);
  });

  it('opens the page in the browser', async () => {
    const { result } = await renderHook(() => useWebPage(PAGE_URL));

    await act(async () => {
      result.current.onOpen();
    });

    expect(openURL).toHaveBeenCalledWith(PAGE_URL);
    expect(result.current.hasFailed).toBe(false);
  });

  it('says when the phone could not open it, until the next try', async () => {
    openURL.mockRejectedValueOnce(new Error('no browser'));
    const { result } = await renderHook(() => useWebPage(PAGE_URL));

    await act(async () => {
      result.current.onOpen();
    });
    await waitFor(() => expect(result.current.hasFailed).toBe(true));

    await act(async () => {
      result.current.onOpen();
    });

    expect(result.current.hasFailed).toBe(false);
  });

  it('forgets the failure once dismissed, without opening anything', async () => {
    openURL.mockRejectedValueOnce(new Error('no browser'));
    const { result } = await renderHook(() => useWebPage(PAGE_URL));
    await act(async () => {
      result.current.onOpen();
    });
    await waitFor(() => expect(result.current.hasFailed).toBe(true));

    await act(async () => {
      result.current.onDismiss();
    });

    expect(result.current.hasFailed).toBe(false);
    expect(openURL).toHaveBeenCalledTimes(1);
  });
});
