import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useNotificationInvitation } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const renderInvitation = async () => {
  const state = createAccountStateWrapper();
  state.notificationService.isInvitationDue.mockReturnValue(okAsync(true));
  const { result } = await renderHook(() => useNotificationInvitation(), {
    wrapper: state.wrapper,
  });
  await waitFor(() => expect(result.current.isDue).toBe(true));

  return { ...state, result };
};

describe('useNotificationInvitation', () => {
  it('is over as soon as it was shown, and the phone remembers it', async () => {
    const { notificationService, result } = await renderInvitation();

    await act(async () => result.current.onShown());

    expect(notificationService.postponeInvitation).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.isDue).toBe(false));
  });

  it('is over at once for whoever asks, before the screens hear of it', async () => {
    const { result } = await renderInvitation();
    const { isStillDue, onShown } = result.current;
    expect(isStillDue()).toBe(true);

    await act(async () => {
      onShown();
      expect(isStillDue()).toBe(false);
    });
  });

  it('is over for now even when the phone cannot remember it', async () => {
    const { notificationService, result } = await renderInvitation();
    notificationService.postponeInvitation.mockReturnValue(
      err({ code: DomainErrorCode.UNEXPECTED }),
    );

    await act(async () => result.current.onShown());

    await waitFor(() => expect(result.current.isDue).toBe(false));
  });

  it('is not due while the phone does not answer', async () => {
    const { notificationService, wrapper } = createAccountStateWrapper();
    notificationService.isInvitationDue.mockReturnValue(
      errAsync({ code: DomainErrorCode.UNEXPECTED }),
    );

    const { result } = await renderHook(() => useNotificationInvitation(), { wrapper });

    await waitFor(() => expect(notificationService.isInvitationDue).toHaveBeenCalled());
    expect(result.current.isDue).toBe(false);
  });
});
