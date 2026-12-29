import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { SUPPORT_EMAIL } from '@/core/webPages';
import { useProblemReport } from '@/hooks';
import { FR } from '@/locales';

describe('useProblemReport', () => {
  const openURL = jest.spyOn(Linking, 'openURL');

  beforeEach(() => {
    openURL.mockReset().mockResolvedValue(undefined);
  });

  afterAll(() => {
    openURL.mockRestore();
  });

  it('opens a message to the support address, with its subject and its body ready', async () => {
    const { result } = await renderHook(() => useProblemReport());

    await act(async () => {
      result.current.onReport();
    });

    expect(openURL).toHaveBeenCalledTimes(1);
    const [address, query = ''] = String(openURL.mock.calls[0]?.[0]).split('?');
    const [subject = '', body = ''] = query.split('&');
    expect(address).toBe(`mailto:${SUPPORT_EMAIL}`);
    expect(decodeURIComponent(subject)).toBe(`subject=${FR.report.subject}`);
    expect(decodeURIComponent(body)).toBe(`body=${FR.report.body}`);
    expect(result.current.error).toBeNull();
  });

  it('gives the address to write to when the phone has no mail app, until dismissed', async () => {
    openURL.mockRejectedValueOnce(new Error('no mail app'));
    const { result } = await renderHook(() => useProblemReport());

    await act(async () => {
      result.current.onReport();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.report.openFailed(SUPPORT_EMAIL)));
    expect(result.current.error).toContain(SUPPORT_EMAIL);

    await act(async () => {
      result.current.onDismiss();
    });

    expect(result.current.error).toBeNull();
  });
});
