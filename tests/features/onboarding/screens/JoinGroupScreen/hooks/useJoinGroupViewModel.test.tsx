import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useJoinGroupViewModel } from '@/features/onboarding/screens/JoinGroupScreen/hooks/useJoinGroupViewModel';
import { FR } from '@/locales';
import { GroupErrorCode, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const GROUP_PREVIEW = { name: 'Covoit’ du bureau', memberCount: 2, firstNames: ['Léa', 'Marc'] };

describe('useJoinGroupViewModel', () => {
  it('waits for the whole code before checking it', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useJoinGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeCode('k7qm4');
    });

    expect(result.current.code).toBe('K7QM-4');
    expect(result.current.codeMaxLength).toBe(9);
    expect(result.current.preview).toBeNull();
    expect(groupService.previewGroup).not.toHaveBeenCalled();
  });

  it('checks a complete code, then joins its group', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(okAsync(GROUP_PREVIEW));
    groupService.joinGroup.mockReturnValue(okAsync(GROUP_ID));

    const { result } = await renderHook(() => useJoinGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeCode('k7qm-4xrp');
    });
    await waitFor(() =>
      expect(result.current.preview).toEqual({
        name: 'Covoit’ du bureau',
        initials: ['L', 'M'],
        membersLabel: 'Léa, Marc',
      }),
    );
    await act(async () => {
      result.current.onJoin();
    });

    expect(result.current.code).toBe('K7QM-4XRP');
    expect(groupService.previewGroup).toHaveBeenCalledWith('K7QM4XRP');
    await waitFor(() => expect(groupService.joinGroup).toHaveBeenCalledWith('K7QM4XRP'));
  });

  it('hands the group once it is joined', async () => {
    const onJoined = jest.fn();
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(okAsync(GROUP_PREVIEW));
    groupService.joinGroup.mockReturnValue(okAsync(GROUP_ID));

    const { result } = await renderHook(() => useJoinGroupViewModel({ onJoined }), { wrapper });
    await act(async () => {
      result.current.onChangeCode('K7QM4XRP');
    });
    await waitFor(() => expect(result.current.preview).not.toBeNull());
    expect(onJoined).not.toHaveBeenCalled();
    await act(async () => {
      result.current.onJoin();
    });

    await waitFor(() => expect(onJoined).toHaveBeenCalledWith(GROUP_ID));
  });

  it('hands nothing when the user is already in the group', async () => {
    const onJoined = jest.fn();
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(okAsync(GROUP_PREVIEW));
    groupService.joinGroup.mockReturnValue(errAsync({ code: GroupErrorCode.ALREADY_MEMBER }));

    const { result } = await renderHook(() => useJoinGroupViewModel({ onJoined }), { wrapper });
    await act(async () => {
      result.current.onChangeCode('K7QM4XRP');
    });
    await waitFor(() => expect(result.current.preview).not.toBeNull());
    await act(async () => {
      result.current.onJoin();
    });

    await waitFor(() => expect(result.current.joinError).toBe(FR.joinGroup.alreadyMember));
    expect(onJoined).not.toHaveBeenCalled();
  });

  it('drops the outcome of a code once it changes', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(errAsync({ code: GroupErrorCode.INVALID_CODE }));

    const { result } = await renderHook(() => useJoinGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeCode('K7QM4XRP');
    });
    await waitFor(() => expect(result.current.codeError).toBe(FR.joinGroup.invalidCode));
    await act(async () => {
      result.current.onChangeCode('K7QM4XR');
    });

    expect(result.current.codeError).toBeUndefined();
    expect(result.current.code).toBe('K7QM-4XR');
  });

  it('ignores a character typed past the end of the code', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(okAsync(GROUP_PREVIEW));

    const { result } = await renderHook(() => useJoinGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeCode('K7QM4XRP');
    });
    await waitFor(() => expect(result.current.preview).not.toBeNull());
    await act(async () => {
      result.current.onChangeCode('K7QM-4XRPZ');
    });

    expect(result.current.preview).not.toBeNull();
    expect(groupService.previewGroup).toHaveBeenCalledTimes(1);
  });

  it('says why joining failed', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(okAsync(GROUP_PREVIEW));
    groupService.joinGroup.mockReturnValue(errAsync({ code: GroupErrorCode.ALREADY_MEMBER }));

    const { result } = await renderHook(() => useJoinGroupViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeCode('K7QM4XRP');
    });
    await waitFor(() => expect(result.current.preview).not.toBeNull());
    await act(async () => {
      result.current.onJoin();
    });

    await waitFor(() => expect(result.current.joinError).toBe(FR.joinGroup.alreadyMember));
  });
});
