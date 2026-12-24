import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useCreatedGroup, useCreateGroup, useMyGroups, useOpenMonths } from '@/state';
import { GroupErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const CREATED_GROUP = {
  groupId: GROUP_ID,
  invitation: { code: 'ABCD2345', expiresAt: '2026-12-30T08:00:00Z' },
};

const useCreation = () => ({
  create: useCreateGroup(),
  created: useCreatedGroup(),
  groups: useMyGroups(),
});

describe('useCreateGroup and useCreatedGroup', () => {
  it('creates the group, loads the groups again and keeps the invitation to share', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));
    const createdGroups = [
      { id: GROUP_ID, name: 'Les Lève-tôt', role: MemberRole.ADMIN, memberCount: 1 },
    ];

    const { result } = await renderHook(() => useCreation(), { wrapper });
    await waitFor(() => expect(result.current.groups.data).toEqual([]));
    expect(result.current.created.createdGroup).toBeNull();
    groupService.listMyGroups.mockReturnValue(okAsync(createdGroups));
    await act(() => result.current.create.mutateAsync(' Les Lève-tôt '));

    expect(groupService.createGroup).toHaveBeenCalledWith(' Les Lève-tôt ');
    // The groups were fetched again before the mutation resolved.
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.groups.data).toEqual(createdGroups));
    await waitFor(() =>
      expect(result.current.created.createdGroup).toEqual({
        ...CREATED_GROUP,
        name: 'Les Lève-tôt',
      }),
    );
  });

  it('keeps nothing for the first steps when it is another group', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));

    const { result } = await renderHook(
      () => ({
        create: useCreateGroup({ isOtherGroup: true }),
        created: useCreatedGroup(),
        groups: useMyGroups(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.groups.data).toEqual([]));
    await act(() => result.current.create.mutateAsync('Les Couche-tard'));

    await waitFor(() => expect(result.current.create.isSuccess).toBe(true));
    expect(groupService.listMyGroups).toHaveBeenCalledTimes(2);
    expect(result.current.created.createdGroup).toBeNull();
  });

  it('loads the open months again, for the one of the group to show', async () => {
    const { groupService, settlementService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));

    const { result } = await renderHook(
      () => ({ create: useCreateGroup(), openMonths: useOpenMonths() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.openMonths.isSuccess).toBe(true));
    await act(() => result.current.create.mutateAsync('Les Lève-tôt'));

    await waitFor(() => expect(settlementService.listOpenMonths).toHaveBeenCalledTimes(2));
  });

  it('forgets the created group once dismissed', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));

    const { result } = await renderHook(() => useCreation(), { wrapper });
    await act(() => result.current.create.mutateAsync('Les Lève-tôt'));
    await waitFor(() => expect(result.current.created.createdGroup).not.toBeNull());
    await act(async () => {
      result.current.created.dismiss();
    });

    await waitFor(() => expect(result.current.created.createdGroup).toBeNull());
  });

  it('keeps no created group when the creation fails', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(
      errAsync({ code: GroupErrorCode.GROUP_LIMIT_REACHED }),
    );

    const { result } = await renderHook(() => useCreation(), { wrapper });
    await act(async () => {
      result.current.create.mutate('Les Lève-tôt');
    });

    await waitFor(() =>
      expect(result.current.create.error).toEqual({ code: GroupErrorCode.GROUP_LIMIT_REACHED }),
    );
    expect(result.current.created.createdGroup).toBeNull();
  });
});
