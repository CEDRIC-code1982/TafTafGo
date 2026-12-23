import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useMyGroups } from '@/state';
import { DomainErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

describe('useMyGroups', () => {
  it('gives the groups of the signed-in user', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    const groups = [
      {
        id: toGroupId('group-1')._unsafeUnwrap(),
        name: 'Les Lève-tôt',
        role: MemberRole.ADMIN,
        memberCount: 3,
      },
    ];
    groupService.listMyGroups.mockReturnValue(okAsync(groups));

    const { result } = await renderHook(() => useMyGroups(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(groups));
  });

  it('exposes the domain error', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useMyGroups(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
