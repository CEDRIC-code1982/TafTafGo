import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useLeaveGroup, useMyGroups } from '@/state';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  toGroupId,
  toMemberId,
} from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const SUCCESSOR_ID = toMemberId('paul')._unsafeUnwrap();
const LEFT_GROUP = { id: GROUP_ID, name: 'Équipe', role: MemberRole.ADMIN, memberCount: 2 };
const OTHER_GROUP = {
  id: toGroupId('group-2')._unsafeUnwrap(),
  name: 'Sud',
  role: MemberRole.MEMBER,
  memberCount: 3,
};

const renderBothHooks = async () => {
  const { groupService, wrapper } = createAccountStateWrapper();
  groupService.listMyGroups.mockReturnValue(okAsync([LEFT_GROUP, OTHER_GROUP]));
  const { result } = await renderHook(() => ({ groups: useMyGroups(), leave: useLeaveGroup() }), {
    wrapper,
  });
  await waitFor(() => expect(result.current.groups.data).toHaveLength(2));

  return { groupService, result };
};

describe('useLeaveGroup', () => {
  it('takes the group out of the list even when loading the groups again fails', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.leaveGroup.mockReturnValue(okAsync(undefined));
    groupService.listMyGroups.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(() =>
      result.current.leave.mutateAsync({ groupId: GROUP_ID, successorId: SUCCESSOR_ID }),
    );

    expect(groupService.leaveGroup).toHaveBeenCalledWith(GROUP_ID, SUCCESSOR_ID);
    await waitFor(() => expect(result.current.groups.data).toEqual([OTHER_GROUP]));
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
  });

  it('leaves the list alone when it was never loaded', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.leaveGroup.mockReturnValue(okAsync(undefined));
    const { result } = await renderHook(() => useLeaveGroup(), { wrapper });

    await act(() => result.current.mutateAsync({ groupId: GROUP_ID, successorId: null }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(groupService.listMyGroups).not.toHaveBeenCalled();
  });

  it('exposes the refusal, keeps the group and loads it again', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.leaveGroup.mockReturnValue(errAsync({ code: GroupErrorCode.TRANSFER_PENDING }));

    await act(() =>
      result.current.leave
        .mutateAsync({ groupId: GROUP_ID, successorId: null })
        .catch(() => undefined),
    );

    await waitFor(() =>
      expect(result.current.leave.error).toEqual({ code: GroupErrorCode.TRANSFER_PENDING }),
    );
    expect(result.current.groups.data).toEqual([LEFT_GROUP, OTHER_GROUP]);
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
  });
});
