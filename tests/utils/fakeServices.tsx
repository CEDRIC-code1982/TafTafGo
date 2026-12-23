import { QueryClient } from '@tanstack/react-query';
import { ok, okAsync } from 'neverthrow';
import type { ReactNode } from 'react';

import type { ServiceContainer, StorageService } from '@/services/serviceContainer';
import { StateProvider } from '@/state';
import {
  toLocalDate,
  toUserId,
  type AuthService,
  type AuthSession,
  type Clock,
  type LocalDate,
} from '@taftafgo/domain/types';

/** A local date for tests, from a string known to be valid. */
export const aLocalDate = (value: string): LocalDate => {
  return toLocalDate(value)._unsafeUnwrap();
};

/** A device store kept in memory, empty unless entries are given. */
export const createMemoryStorage = (entries: Record<string, string> = {}): StorageService => {
  const values = new Map(Object.entries(entries));

  return {
    readString: (key) => ok(values.get(key) ?? null),
    writeString: (key, value) => {
      values.set(key, value);

      return ok(undefined);
    },
    remove: (key) => {
      values.delete(key);

      return ok(undefined);
    },
  };
};

/** An auth service where nobody is signed in and every call succeeds, unless a test says otherwise. */
export const createFakeAuthService = (): jest.Mocked<AuthService> => ({
  requestSignInLink: jest.fn<
    ReturnType<AuthService['requestSignInLink']>,
    Parameters<AuthService['requestSignInLink']>
  >(() => okAsync(undefined)),
  completeSignIn: jest.fn<
    ReturnType<AuthService['completeSignIn']>,
    Parameters<AuthService['completeSignIn']>
  >(),
  signInWithEmailCode: jest.fn<
    ReturnType<AuthService['signInWithEmailCode']>,
    Parameters<AuthService['signInWithEmailCode']>
  >(),
  getSession: jest.fn<ReturnType<AuthService['getSession']>, Parameters<AuthService['getSession']>>(
    () => okAsync(null),
  ),
  signOut: jest.fn<ReturnType<AuthService['signOut']>, Parameters<AuthService['signOut']>>(() =>
    okAsync(undefined),
  ),
});

/**
 * A service container whose ports and services are fakes: only the clock is given, plus the auth
 * service and the query cache store when a test needs them set up.
 */
export const createFakeServices = (
  clock: Clock,
  queryCacheStorage: StorageService = createMemoryStorage(),
  authService: AuthService = createFakeAuthService(),
): ServiceContainer => ({
  authService,
  clock,
  entitlements: { canUse: jest.fn() },
  groupService: { createGroup: jest.fn(), previewGroup: jest.fn(), joinGroup: jest.fn() },
  tripService: { splitCost: jest.fn() },
  queryCacheStorage,
});

/** A session of a signed-in account, for tests. */
export const aSession = (): AuthSession => ({
  userId: toUserId('user-1')._unsafeUnwrap(),
  email: 'lea@example.com',
});

/**
 * Query client for tests: errors show at once instead of after three retries, and no garbage
 * collection timer outlives the test.
 */
export const createTestQueryClient = (): QueryClient => {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
};

/** Wrapper for renderHook and render: the real state layer over fake services. */
export const createStateWrapper = (services: ServiceContainer) => {
  const queryClient = createTestQueryClient();
  const StateWrapper = (props: { children: ReactNode }) => (
    <StateProvider queryClient={queryClient} services={services}>
      {props.children}
    </StateProvider>
  );

  return StateWrapper;
};

/** The state layer over fake services, with the auth service the test sets up. */
export const createAuthStateWrapper = () => {
  const authService = createFakeAuthService();
  const clock: Clock = { today: () => ok(aLocalDate('2026-12-18')) };
  const wrapper = createStateWrapper(createFakeServices(clock, createMemoryStorage(), authService));

  return { authService, wrapper };
};
