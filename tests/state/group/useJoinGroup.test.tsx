import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useJoinGroup, useMyGroups } from '@/state';
import { GroupErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();

const useGroupsAndJoin = () => ({ groups: useMyGroups(), join: useJoinGroup() });

describe('useJoinGroup', () => {
  it('joins the group, then loads the groups again before it settles', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.joinGroup.mockReturnValue(okAsync(GROUP_ID));
    const joinedGroups = [
      { id: GROUP_ID, name: 'Les Lève-tôt', role: MemberRole.MEMBER, memberCount: 3 },
    ];

    const { result } = await renderHook(() => useGroupsAndJoin(), { wrapper });
    await waitFor(() => expect(result.current.groups.data).toEqual([]));
    groupService.listMyGroups.mockReturnValue(okAsync(joinedGroups));
    await act(() => result.current.join.mutateAsync('ABCD2345'));

    expect(groupService.joinGroup).toHaveBeenCalledWith('ABCD2345');
    // The groups were fetched again before the mutation resolved.
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.groups.data).toEqual(joinedGroups));
  });

  it('exposes the domain error', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.joinGroup.mockReturnValue(errAsync({ code: GroupErrorCode.ALREADY_MEMBER }));

    const { result } = await renderHook(() => useJoinGroup(), { wrapper });
    await act(async () => {
      result.current.mutate('ABCD2345');
    });

    await waitFor(() =>
      expect(result.current.error).toEqual({ code: GroupErrorCode.ALREADY_MEMBER }),
    );
  });
});
