import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { usePreviewGroup } from '@/state';
import { GroupErrorCode } from '@taftafgo/domain/types';

describe('usePreviewGroup', () => {
  it('gives the group behind a code', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    const preview = { name: 'Les Lève-tôt', memberCount: 2, firstNames: ['Marc', 'Paul'] };
    groupService.previewGroup.mockReturnValue(okAsync(preview));

    const { result } = await renderHook(() => usePreviewGroup(), { wrapper });
    await act(() => result.current.mutateAsync('ABCD2345'));

    expect(groupService.previewGroup).toHaveBeenCalledWith('ABCD2345');
    await waitFor(() => expect(result.current.data).toEqual(preview));
  });

  it('exposes the domain error', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.previewGroup.mockReturnValue(errAsync({ code: GroupErrorCode.INVALID_CODE }));

    const { result } = await renderHook(() => usePreviewGroup(), { wrapper });
    await act(async () => {
      result.current.mutate('ABCD2345');
    });

    await waitFor(() =>
      expect(result.current.error).toEqual({ code: GroupErrorCode.INVALID_CODE }),
    );
  });
});
