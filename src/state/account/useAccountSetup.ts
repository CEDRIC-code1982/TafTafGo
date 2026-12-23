import { useIsMutating, type UseQueryResult } from '@tanstack/react-query';

import { useCreatedGroup } from '../group/useCreatedGroup';
import { CREATE_GROUP_MUTATION_KEY } from '../group/useCreateGroup';
import { useMyGroups } from '../group/useMyGroups';
import { useMyProfile } from '../profile/useMyProfile';
import type { DomainErrorCode, GroupErrorCode, ProfileErrorCode } from '@taftafgo/domain/types';

/** Where a signed-in account stands before it can use the app. */
export const AccountSetupStep = {
  LOADING: 'loading',
  /** Nothing loaded yet and the server could not be reached: show an error to retry. */
  ERROR: 'error',
  FIRST_NAME: 'firstName',
  /** A group was just created: share its code before moving on. */
  GROUP_CREATED: 'groupCreated',
  /** Join a group with a code, or create one. */
  GROUP: 'group',
  READY: 'ready',
} as const;
export type AccountSetupStep = (typeof AccountSetupStep)[keyof typeof AccountSetupStep];

export interface AccountSetupError {
  code: ProfileErrorCode | GroupErrorCode | DomainErrorCode;
}

export type AccountSetup =
  | {
      step: typeof AccountSetupStep.ERROR;
      error: AccountSetupError;
      retry: () => void;
    }
  | {
      step: Exclude<AccountSetupStep, typeof AccountSetupStep.ERROR>;
    };

/** Loading, or an error to retry, while a query has no data yet; null once it has some. */
const toPendingSetup = <D, E extends AccountSetupError>(
  query: UseQueryResult<D, E>,
): AccountSetup | null => {
  if (query.data !== undefined) {
    return null;
  }
  if (query.isError) {
    return {
      step: AccountSetupStep.ERROR,
      error: query.error,
      retry: () => {
        query.refetch().catch(() => undefined);
      },
    };
  }

  return { step: AccountSetupStep.LOADING };
};

/**
 * The step a signed-in account is at: a first name first, then a group, then the app. Data
 * kept on the device counts even when the server cannot be reached, so that a known account
 * opens the app offline; an error shows only when nothing was ever loaded.
 */
export const useAccountSetup = (): AccountSetup => {
  const profile = useMyProfile();
  const groups = useMyGroups();
  const created = useCreatedGroup();
  const creationCount = useIsMutating({ mutationKey: CREATE_GROUP_MUTATION_KEY });

  if (created.createdGroup !== null) {
    return { step: AccountSetupStep.GROUP_CREATED };
  }
  // The groups load again before the creation settles: without this, the app would flash
  // between the creation and the screen that shares the code.
  if (creationCount > 0) {
    return { step: AccountSetupStep.GROUP };
  }
  const pendingProfile = toPendingSetup(profile);
  if (pendingProfile !== null) {
    return pendingProfile;
  }
  if (profile.data === null) {
    return { step: AccountSetupStep.FIRST_NAME };
  }
  const pendingGroups = toPendingSetup(groups);
  if (pendingGroups !== null) {
    return pendingGroups;
  }
  if (groups.data?.length === 0) {
    return { step: AccountSetupStep.GROUP };
  }

  return { step: AccountSetupStep.READY };
};
