import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupError, GroupPreview } from '@taftafgo/domain/types';

/**
 * Shows what an invitation code leads to before joining. It is a mutation, not a query: each
 * check counts against the attempts the server allows, so it runs only when asked and its
 * answer is never kept on the device.
 */
export const usePreviewGroup = (): UseMutationResult<GroupPreview, GroupError, string> => {
  const services = useServices();

  return useMutation<GroupPreview, GroupError, string>({
    mutationFn: (code) => toQueryPromise(services.groupService.previewGroup(code)),
  });
};
