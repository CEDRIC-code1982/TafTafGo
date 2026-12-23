import { act, renderHook, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';
import { Share } from 'react-native';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useGroupCreatedViewModel } from '@/features/onboarding/screens/GroupCreatedScreen/hooks/useGroupCreatedViewModel';
import { formatDate } from '@/locales';
import { useCreateGroup } from '@/state';
import { toGroupId } from '@taftafgo/domain/types';

const EXPIRES_AT = '2026-12-30T08:00:00Z';

const useCreationAndViewModel = () => ({
  create: useCreateGroup(),
  viewModel: useGroupCreatedViewModel(),
});

const renderCreatedGroup = async () => {
  const { groupService, wrapper } = createAccountStateWrapper();
  groupService.createGroup.mockReturnValue(
    okAsync({
      groupId: toGroupId('group-1')._unsafeUnwrap(),
      invitation: { code: 'ABCD2345', expiresAt: EXPIRES_AT },
    }),
  );
  const rendered = await renderHook(() => useCreationAndViewModel(), { wrapper });
  await act(() => rendered.result.current.create.mutateAsync('Les Lève-tôt'));
  await waitFor(() => expect(rendered.result.current.viewModel.content).not.toBeNull());

  return rendered;
};

describe('useGroupCreatedViewModel', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('has nothing to show before a group is created', async () => {
    const { wrapper } = createAccountStateWrapper();
    const share = jest.spyOn(Share, 'share');

    const { result } = await renderHook(() => useGroupCreatedViewModel(), { wrapper });
    result.current.onShare();

    expect(result.current.content).toBeNull();
    expect(share).not.toHaveBeenCalled();
  });

  it('shows the code of the new group as it reads', async () => {
    const { result } = await renderCreatedGroup();

    expect(result.current.viewModel.content).toEqual({
      text: 'Partage ce code pour que tes collègues rejoignent « Les Lève-tôt ».',
      code: 'ABCD-2345',
      expiryLabel: `Valable jusqu’au ${formatDate(new Date(EXPIRES_AT))}.`,
    });
  });

  it('hands the code to the share sheet, even when it is closed', async () => {
    const share = jest.spyOn(Share, 'share').mockRejectedValue(new Error('dismissed'));
    const { result } = await renderCreatedGroup();

    await act(async () => {
      result.current.viewModel.onShare();
    });

    expect(share).toHaveBeenCalledWith({
      message: 'Rejoins « Les Lève-tôt » sur TafTafGo avec le code ABCD-2345.',
    });
  });

  it('forgets the new group once the user moves on', async () => {
    const { result } = await renderCreatedGroup();

    await act(async () => {
      result.current.viewModel.onContinue();
    });

    await waitFor(() => expect(result.current.viewModel.content).toBeNull());
  });
});
