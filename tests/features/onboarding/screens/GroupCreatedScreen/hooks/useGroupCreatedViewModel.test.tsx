import { act, renderHook } from '@testing-library/react-native';
import { Share } from 'react-native';

import { useGroupCreatedViewModel } from '@/features/onboarding/screens/GroupCreatedScreen/hooks/useGroupCreatedViewModel';
import { formatDate } from '@/locales';
import { toGroupId } from '@taftafgo/domain/types';

const EXPIRES_AT = '2026-12-30T08:00:00Z';
const NEW_GROUP = {
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  name: 'Les Lève-tôt',
  invitation: { code: 'ABCD2345', expiresAt: EXPIRES_AT },
};

describe('useGroupCreatedViewModel', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('has nothing to show or share without a new group', async () => {
    const share = jest.spyOn(Share, 'share');

    const { result } = await renderHook(() => useGroupCreatedViewModel(null));
    result.current.onShare();

    expect(result.current.content).toBeNull();
    expect(share).not.toHaveBeenCalled();
  });

  it('shows the code of the new group as it reads', async () => {
    const { result } = await renderHook(() => useGroupCreatedViewModel(NEW_GROUP));

    expect(result.current.content).toEqual({
      text: 'Partage ce code pour que tes collègues rejoignent « Les Lève-tôt ».',
      code: 'ABCD-2345',
      expiryLabel: `Valable jusqu’au ${formatDate(new Date(EXPIRES_AT))}.`,
    });
  });

  it('hands the code to the share sheet, even when it is closed', async () => {
    const share = jest.spyOn(Share, 'share').mockRejectedValue(new Error('dismissed'));
    const { result } = await renderHook(() => useGroupCreatedViewModel(NEW_GROUP));

    await act(async () => {
      result.current.onShare();
    });

    expect(share).toHaveBeenCalledWith({
      message: 'Rejoins « Les Lève-tôt » sur TafTafGo avec le code ABCD-2345.',
    });
  });
});
