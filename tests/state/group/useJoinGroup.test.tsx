import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { useClosedMonths, useJoinGroup, useMyGroups, useOpenMonths, useTrips } from '@/state';
import { GroupErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

const useGroupsAndJoin = () => ({ groups: useMyGroups(), join: useJoinGroup() });

describe('useJoinGroup', () => {
  it('loads the open and closed months again, for those of the group to show', async () => {
    const { groupService, settlementService, wrapper } = createAccountStateWrapper();
    groupService.joinGroup.mockReturnValue(okAsync(GROUP_ID));

    const { result } = await renderHook(
      () => ({ closed: useClosedMonths(), join: useJoinGroup(), open: useOpenMonths() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.open.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.closed.isSuccess).toBe(true));
    await act(() => result.current.join.mutateAsync('ABCD2345'));

    await waitFor(() => expect(settlementService.listOpenMonths).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(settlementService.listClosedMonths).toHaveBeenCalledTimes(2));
  });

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

  it('loads the trips again, for those of the group to show', async () => {
    const { groupService, tripService, wrapper } = createAccountStateWrapper();
    groupService.joinGroup.mockReturnValue(okAsync(GROUP_ID));

    const { result } = await renderHook(() => ({ join: useJoinGroup(), trips: useTrips(PERIOD) }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.trips.isSuccess).toBe(true));
    expect(tripService.listTrips).toHaveBeenCalledTimes(1);
    await act(() => result.current.join.mutateAsync('ABCD2345'));

    await waitFor(() => expect(tripService.listTrips).toHaveBeenCalledTimes(2));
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
