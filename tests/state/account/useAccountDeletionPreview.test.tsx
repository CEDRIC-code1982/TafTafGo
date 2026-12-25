import { useQueryClient } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aGroupDeparture } from '../../utils/accountFixtures';
import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useAccountDeletionPreview } from '@/state';
import { isQueryPersisted } from '@/state/persistence/queryPersister';
import { DomainErrorCode } from '@taftafgo/domain/types';

const usePreviewAndClient = () => ({
  preview: useAccountDeletionPreview(),
  queryClient: useQueryClient(),
});

describe('useAccountDeletionPreview', () => {
  it('reads what the deletion changes in each group', async () => {
    const { accountService, wrapper } = createAccountStateWrapper();
    accountService.previewDeletion.mockReturnValue(okAsync([aGroupDeparture()]));

    const { result } = await renderHook(() => usePreviewAndClient(), { wrapper });

    await waitFor(() => expect(result.current.preview.data).toEqual([aGroupDeparture()]));
  });

  it('gives the error of the server', async () => {
    const { accountService, wrapper } = createAccountStateWrapper();
    accountService.previewDeletion.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => usePreviewAndClient(), { wrapper });

    await waitFor(() =>
      expect(result.current.preview.error).toEqual({ code: DomainErrorCode.OFFLINE }),
    );
  });

  it('is never written on the phone: an old summary would mislead', async () => {
    const { wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => usePreviewAndClient(), { wrapper });
    await waitFor(() => expect(result.current.preview.isSuccess).toBe(true));
    result.current.queryClient.setQueryData(['groups'], ['group-1']);

    const queryCache = result.current.queryClient.getQueryCache();
    const preview = queryCache.find({ queryKey: ['accountDeletionPreview'] });
    const groups = queryCache.find({ queryKey: ['groups'] });
    expect(preview && isQueryPersisted(preview)).toBe(false);
    expect(groups && isQueryPersisted(groups)).toBe(true);
  });
});
