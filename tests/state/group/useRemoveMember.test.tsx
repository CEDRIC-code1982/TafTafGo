import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useGroupDetails, useRemoveMember } from '@/state';
import { DomainErrorCode, toGroupId, toMemberId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const MEMBER_ID = toMemberId('paul')._unsafeUnwrap();
const DETAILS = { id: GROUP_ID, name: 'Équipe', members: [], invitation: null };

const renderBothHooks = async () => {
  const { groupService, wrapper } = createAccountStateWrapper();
  groupService.getGroupDetails.mockReturnValue(okAsync(DETAILS));
  const { result } = await renderHook(
    () => ({ details: useGroupDetails(GROUP_ID), remove: useRemoveMember() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.details.data).toEqual(DETAILS));

  return { groupService, result };
};

describe('useRemoveMember', () => {
  it('removes the member and loads the group again', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.removeMember.mockReturnValue(okAsync(undefined));

    await act(() => result.current.remove.mutateAsync({ groupId: GROUP_ID, memberId: MEMBER_ID }));

    expect(groupService.removeMember).toHaveBeenCalledWith(MEMBER_ID);
    expect(groupService.getGroupDetails).toHaveBeenCalledTimes(2);
  });

  it('exposes the refusal and loads the group again', async () => {
    const { groupService, result } = await renderBothHooks();
    groupService.removeMember.mockReturnValue(errAsync({ code: DomainErrorCode.NOT_FOUND }));

    await act(() =>
      result.current.remove
        .mutateAsync({ groupId: GROUP_ID, memberId: MEMBER_ID })
        .catch(() => undefined),
    );

    await waitFor(() =>
      expect(result.current.remove.error).toEqual({ code: DomainErrorCode.NOT_FOUND }),
    );
    expect(groupService.getGroupDetails).toHaveBeenCalledTimes(2);
  });
});
