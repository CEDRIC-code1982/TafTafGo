import { useMutationState, useQueryClient } from '@tanstack/react-query';

import { CREATE_GROUP_MUTATION_KEY } from './useCreateGroup';
import type { CreatedGroup } from '@taftafgo/domain/types';

/** A group just created, with the name it was created under. */
export interface NewGroup extends CreatedGroup {
  name: string;
}

export interface CreatedGroupState {
  /** The last group created and not dismissed yet, or null. */
  createdGroup: NewGroup | null;
  /** Forgets the created group, once its code is shared or put aside. */
  dismiss: () => void;
}

/** The group just created, until the user moves on from the screen that shares its code. */
export const useCreatedGroup = (): CreatedGroupState => {
  const queryClient = useQueryClient();
  const createdGroups = useMutationState({
    filters: { mutationKey: CREATE_GROUP_MUTATION_KEY, status: 'success' },
    select: (mutation): NewGroup | null => {
      const data = mutation.state.data as CreatedGroup | undefined;
      const name = mutation.state.variables;
      if (data === undefined || typeof name !== 'string') {
        return null;
      }

      return { ...data, name: name.trim() };
    },
  });

  const dismiss = () => {
    const mutationCache = queryClient.getMutationCache();
    for (const mutation of mutationCache.findAll({ mutationKey: CREATE_GROUP_MUTATION_KEY })) {
      mutationCache.remove(mutation);
    }
  };

  return { createdGroup: createdGroups.at(-1) ?? null, dismiss };
};
