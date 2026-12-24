import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useCreateGroupViewModel } from '@/features/onboarding/screens/CreateGroupScreen/hooks/useCreateGroupViewModel';
import { FR } from '@/locales';
import { GroupErrorCode, toGroupId } from '@taftafgo/domain/types';

const CREATED_GROUP = {
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  invitation: { code: 'ABCD2345', expiresAt: '2026-12-30T08:00:00Z' },
};

describe('useCreateGroupViewModel', () => {
  it('asks for a name before creating anything', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useCreateGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.createGroup.required));
    expect(groupService.createGroup).not.toHaveBeenCalled();
  });

  it('creates the group with the name without its surrounding spaces', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));

    const { result } = await renderHook(() => useCreateGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeName(' Les Lève-tôt ');
    });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(groupService.createGroup).toHaveBeenCalledWith('Les Lève-tôt'));
    expect(result.current.maxLength).toBe(80);
  });

  it('hands the group once it is created', async () => {
    const onCreated = jest.fn();
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(okAsync(CREATED_GROUP));

    const { result } = await renderHook(() => useCreateGroupViewModel({ onCreated }), { wrapper });
    await act(async () => {
      result.current.onChangeName('Les Lève-tôt');
    });
    expect(onCreated).not.toHaveBeenCalled();
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() =>
      expect(onCreated).toHaveBeenCalledWith({ ...CREATED_GROUP, name: 'Les Lève-tôt' }),
    );
  });

  it('shows the refusal of the server, then drops it once the name changes', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(
      errAsync({ code: GroupErrorCode.GROUP_LIMIT_REACHED }),
    );

    const { result } = await renderHook(() => useCreateGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeName('Les Lève-tôt');
    });
    await act(async () => {
      result.current.onSubmit();
    });
    await waitFor(() => expect(result.current.error).toBe(FR.createGroup.limitReached));
    await act(async () => {
      result.current.onChangeName('Les Couche-tard');
    });

    await waitFor(() => expect(result.current.error).toBeUndefined());
  });
});
