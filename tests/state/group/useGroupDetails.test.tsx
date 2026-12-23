import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useGroupDetails } from '@/state';
import { DomainErrorCode, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();

describe('useGroupDetails', () => {
  it('gives the members and the code of the group', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    const details = {
      id: GROUP_ID,
      name: 'Les Lève-tôt',
      members: [],
      invitation: { code: 'ABCD2345', expiresAt: '2026-12-25T12:00:00Z' },
    };
    groupService.getGroupDetails.mockReturnValue(okAsync(details));

    const { result } = await renderHook(() => useGroupDetails(GROUP_ID), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(details));
    expect(groupService.getGroupDetails).toHaveBeenCalledWith(GROUP_ID);
  });

  it('waits for the group to be known', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useGroupDetails(undefined), { wrapper });

    expect(result.current.isPending).toBe(true);
    expect(groupService.getGroupDetails).not.toHaveBeenCalled();
  });

  it('exposes the domain error', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.getGroupDetails.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useGroupDetails(GROUP_ID), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
