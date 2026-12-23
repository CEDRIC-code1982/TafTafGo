import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useGroupDetails, useRegenerateInvitation } from '@/state';
import { DomainErrorCode, GroupErrorCode, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const DETAILS = {
  id: GROUP_ID,
  name: 'Les Lève-tôt',
  members: [],
  invitation: { code: 'ABCD2345', expiresAt: '2026-12-25T12:00:00Z' },
};
const NEW_INVITATION = { code: 'EFGH6789', expiresAt: '2027-01-01T12:00:00Z' };

const renderBothHooks = async () => {
  const { groupService, wrapper } = createAccountStateWrapper();
  groupService.getGroupDetails.mockReturnValueOnce(okAsync(DETAILS));
  const { result } = await renderHook(
    () => ({ details: useGroupDetails(GROUP_ID), regenerate: useRegenerateInvitation() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.details.data).toEqual(DETAILS));

  return { groupService, result };
};

describe('useRegenerateInvitation', () => {
  it('shows the new code even when loading the group again fails', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.regenerateInvitation.mockReturnValue(okAsync(NEW_INVITATION));
    groupService.getGroupDetails.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(() => result.current.regenerate.mutateAsync(GROUP_ID));

    expect(groupService.regenerateInvitation).toHaveBeenCalledWith(GROUP_ID);
    await waitFor(() => expect(result.current.details.data?.invitation).toEqual(NEW_INVITATION));
    expect(groupService.getGroupDetails).toHaveBeenCalledTimes(2);
  });

  it('writes nothing for a group that was never loaded', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.regenerateInvitation.mockReturnValue(okAsync(NEW_INVITATION));
    const { result } = await renderHook(() => useRegenerateInvitation(), { wrapper });

    await act(() => result.current.mutateAsync(GROUP_ID));

    await waitFor(() => expect(result.current.data).toEqual(NEW_INVITATION));
    expect(groupService.getGroupDetails).not.toHaveBeenCalled();
  });

  it('exposes the refusal and loads the group again', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.regenerateInvitation.mockReturnValue(errAsync({ code: GroupErrorCode.NOT_ADMIN }));
    groupService.getGroupDetails.mockReturnValue(okAsync(DETAILS));

    await act(() => result.current.regenerate.mutateAsync(GROUP_ID).catch(() => undefined));

    await waitFor(() =>
      expect(result.current.regenerate.error).toEqual({ code: GroupErrorCode.NOT_ADMIN }),
    );
    expect(groupService.getGroupDetails).toHaveBeenCalledTimes(2);
  });
});
