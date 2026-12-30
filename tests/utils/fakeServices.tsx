import { QueryClient } from '@tanstack/react-query';
import { ok, okAsync } from 'neverthrow';
import type { ReactNode } from 'react';

import { aMonthTrips } from './settlementFixtures';
import type { ServiceContainer, StorageService } from '@/services/serviceContainer';
import { StateProvider } from '@/state';
import {
  NotificationStatus,
  toLocalDate,
  toUserId,
  type AccountService,
  type AuthService,
  type AuthSession,
  type Clock,
  type GroupService,
  type LocalDate,
  type NotificationService,
  type ProfileService,
  type SettlementService,
  type StatementService,
  type TripService,
  type WeekService,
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

/** An account service whose every method is a mock without implementation. */
export const createFakeAccountService = (): jest.Mocked<AccountService> => ({
  previewDeletion: jest.fn<
    ReturnType<AccountService['previewDeletion']>,
    Parameters<AccountService['previewDeletion']>
  >(),
  deleteMyAccount: jest.fn<
    ReturnType<AccountService['deleteMyAccount']>,
    Parameters<AccountService['deleteMyAccount']>
  >(),
});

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
  signInWithPassword: jest.fn<
    ReturnType<AuthService['signInWithPassword']>,
    Parameters<AuthService['signInWithPassword']>
  >(),
  getSession: jest.fn<ReturnType<AuthService['getSession']>, Parameters<AuthService['getSession']>>(
    () => okAsync(null),
  ),
  signOut: jest.fn<ReturnType<AuthService['signOut']>, Parameters<AuthService['signOut']>>(() =>
    okAsync(undefined),
  ),
});

/** A group service whose every method is a mock without implementation. */
export const createFakeGroupService = (): jest.Mocked<GroupService> => ({
  createGroup: jest.fn<
    ReturnType<GroupService['createGroup']>,
    Parameters<GroupService['createGroup']>
  >(),
  previewGroup: jest.fn<
    ReturnType<GroupService['previewGroup']>,
    Parameters<GroupService['previewGroup']>
  >(),
  joinGroup: jest.fn<
    ReturnType<GroupService['joinGroup']>,
    Parameters<GroupService['joinGroup']>
  >(),
  listMyGroups: jest.fn<
    ReturnType<GroupService['listMyGroups']>,
    Parameters<GroupService['listMyGroups']>
  >(),
  getGroupDetails: jest.fn<
    ReturnType<GroupService['getGroupDetails']>,
    Parameters<GroupService['getGroupDetails']>
  >(),
  regenerateInvitation: jest.fn<
    ReturnType<GroupService['regenerateInvitation']>,
    Parameters<GroupService['regenerateInvitation']>
  >(),
  leaveGroup: jest.fn<
    ReturnType<GroupService['leaveGroup']>,
    Parameters<GroupService['leaveGroup']>
  >(),
  removeMember: jest.fn<
    ReturnType<GroupService['removeMember']>,
    Parameters<GroupService['removeMember']>
  >(),
});

/**
 * A notification service on a phone that receives nothing, like an iPhone, unless a test says
 * otherwise: no invitation, no tap, and leaving the phone always works.
 */
export const createFakeNotificationService = (): jest.Mocked<NotificationService> => ({
  getStatus: jest.fn<
    ReturnType<NotificationService['getStatus']>,
    Parameters<NotificationService['getStatus']>
  >(() => okAsync(NotificationStatus.UNSUPPORTED)),
  enable: jest.fn<
    ReturnType<NotificationService['enable']>,
    Parameters<NotificationService['enable']>
  >(() => okAsync(NotificationStatus.UNSUPPORTED)),
  isInvitationDue: jest.fn<
    ReturnType<NotificationService['isInvitationDue']>,
    Parameters<NotificationService['isInvitationDue']>
  >(() => okAsync(false)),
  postponeInvitation: jest.fn<
    ReturnType<NotificationService['postponeInvitation']>,
    Parameters<NotificationService['postponeInvitation']>
  >(() => ok(undefined)),
  refreshRegistration: jest.fn<
    ReturnType<NotificationService['refreshRegistration']>,
    Parameters<NotificationService['refreshRegistration']>
  >(() => okAsync(undefined)),
  forgetPhone: jest.fn<
    ReturnType<NotificationService['forgetPhone']>,
    Parameters<NotificationService['forgetPhone']>
  >(() => okAsync(undefined)),
  retryPendingRemoval: jest.fn<
    ReturnType<NotificationService['retryPendingRemoval']>,
    Parameters<NotificationService['retryPendingRemoval']>
  >(() => okAsync(undefined)),
  watchTaps: jest.fn<
    ReturnType<NotificationService['watchTaps']>,
    Parameters<NotificationService['watchTaps']>
  >(() => ok(() => undefined)),
});

/** A profile service whose every method is a mock without implementation. */
export const createFakeProfileService = (): jest.Mocked<ProfileService> => ({
  getMyProfile: jest.fn<
    ReturnType<ProfileService['getMyProfile']>,
    Parameters<ProfileService['getMyProfile']>
  >(),
  setFirstName: jest.fn<
    ReturnType<ProfileService['setFirstName']>,
    Parameters<ProfileService['setFirstName']>
  >(),
});

/** A settlement service whose every method is a mock without implementation. */
export const createFakeSettlementService = (): jest.Mocked<SettlementService> => ({
  listOpenMonths: jest.fn<
    ReturnType<SettlementService['listOpenMonths']>,
    Parameters<SettlementService['listOpenMonths']>
  >(),
  listClosedMonths: jest.fn<
    ReturnType<SettlementService['listClosedMonths']>,
    Parameters<SettlementService['listClosedMonths']>
  >(),
  listPastMonths: jest.fn<
    ReturnType<SettlementService['listPastMonths']>,
    Parameters<SettlementService['listPastMonths']>
  >(),
  getMonthTrips: jest.fn<
    ReturnType<SettlementService['getMonthTrips']>,
    Parameters<SettlementService['getMonthTrips']>
  >(),
  declarePayment: jest.fn<
    ReturnType<SettlementService['declarePayment']>,
    Parameters<SettlementService['declarePayment']>
  >(),
  cancelPayment: jest.fn<
    ReturnType<SettlementService['cancelPayment']>,
    Parameters<SettlementService['cancelPayment']>
  >(),
  confirmPayment: jest.fn<
    ReturnType<SettlementService['confirmPayment']>,
    Parameters<SettlementService['confirmPayment']>
  >(),
  refusePayment: jest.fn<
    ReturnType<SettlementService['refusePayment']>,
    Parameters<SettlementService['refusePayment']>
  >(),
});

/**
 * A statement service that offers no statement, like a group without the feature, unless a test
 * says otherwise: creating and deleting always work.
 */
export const createFakeStatementService = (): jest.Mocked<StatementService> => ({
  canCreateStatement: jest.fn<
    ReturnType<StatementService['canCreateStatement']>,
    Parameters<StatementService['canCreateStatement']>
  >(() => okAsync(false)),
  createStatement: jest.fn<
    ReturnType<StatementService['createStatement']>,
    Parameters<StatementService['createStatement']>
  >(() => okAsync(undefined)),
  deleteStatements: jest.fn<
    ReturnType<StatementService['deleteStatements']>,
    Parameters<StatementService['deleteStatements']>
  >(() => okAsync(undefined)),
});

/** A trip service whose every method is a mock without implementation. */
export const createFakeTripService = (): jest.Mocked<TripService> => ({
  splitCost: jest.fn<ReturnType<TripService['splitCost']>, Parameters<TripService['splitCost']>>(),
  listTrips: jest.fn<ReturnType<TripService['listTrips']>, Parameters<TripService['listTrips']>>(),
  joinTrip: jest.fn<ReturnType<TripService['joinTrip']>, Parameters<TripService['joinTrip']>>(),
  leaveTrip: jest.fn<ReturnType<TripService['leaveTrip']>, Parameters<TripService['leaveTrip']>>(),
  previewFullCar: jest.fn<
    ReturnType<TripService['previewFullCar']>,
    Parameters<TripService['previewFullCar']>
  >(),
  proposeTrip: jest.fn<
    ReturnType<TripService['proposeTrip']>,
    Parameters<TripService['proposeTrip']>
  >(),
  updateTrip: jest.fn<
    ReturnType<TripService['updateTrip']>,
    Parameters<TripService['updateTrip']>
  >(),
  cancelTrip: jest.fn<
    ReturnType<TripService['cancelTrip']>,
    Parameters<TripService['cancelTrip']>
  >(),
  validateTrip: jest.fn<
    ReturnType<TripService['validateTrip']>,
    Parameters<TripService['validateTrip']>
  >(),
  listCandidates: jest.fn<
    ReturnType<TripService['listCandidates']>,
    Parameters<TripService['listCandidates']>
  >(),
});

/** A week service whose every method is a mock without implementation. */
export const createFakeWeekService = (): jest.Mocked<WeekService> => ({
  getTypicalWeek: jest.fn<
    ReturnType<WeekService['getTypicalWeek']>,
    Parameters<WeekService['getTypicalWeek']>
  >(),
  saveTypicalWeek: jest.fn<
    ReturnType<WeekService['saveTypicalWeek']>,
    Parameters<WeekService['saveTypicalWeek']>
  >(),
  listDayPlans: jest.fn<
    ReturnType<WeekService['listDayPlans']>,
    Parameters<WeekService['listDayPlans']>
  >(),
  setDayPlan: jest.fn<
    ReturnType<WeekService['setDayPlan']>,
    Parameters<WeekService['setDayPlan']>
  >(),
  getTodayPresence: jest.fn<
    ReturnType<WeekService['getTodayPresence']>,
    Parameters<WeekService['getTodayPresence']>
  >(),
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
  accountService: createFakeAccountService(),
  authService,
  clock,
  entitlements: { canUse: jest.fn() },
  groupService: createFakeGroupService(),
  notificationService: createFakeNotificationService(),
  profileService: createFakeProfileService(),
  settlementService: createFakeSettlementService(),
  statementService: createFakeStatementService(),
  tripService: createFakeTripService(),
  weekService: createFakeWeekService(),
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

/**
 * The state layer over fake services, with the account, auth, profile, group, notification,
 * settlement, statement, trip and week services the test sets up, and the store of the query
 * cache: by default someone is signed in, can delete their account, has a first name, belongs to
 * no group, has a phone without notifications, has no month to settle nor any statement to
 * create, sees no trip, has no typical week and no colleague at the office.
 * Today is Friday 18 December, the last working day of its week, unless a day is given.
 */
export const createAccountStateWrapper = (today = '2026-12-18') => {
  const queryCacheStorage = createMemoryStorage();
  const accountService = createFakeAccountService();
  accountService.previewDeletion.mockReturnValue(okAsync([]));
  accountService.deleteMyAccount.mockReturnValue(okAsync(undefined));
  const authService = createFakeAuthService();
  authService.getSession.mockReturnValue(okAsync(aSession()));
  const profileService = createFakeProfileService();
  profileService.getMyProfile.mockReturnValue(okAsync({ firstName: 'Léa' }));
  const groupService = createFakeGroupService();
  groupService.listMyGroups.mockReturnValue(okAsync([]));
  const notificationService = createFakeNotificationService();
  const settlementService = createFakeSettlementService();
  settlementService.listOpenMonths.mockReturnValue(okAsync([]));
  settlementService.listClosedMonths.mockReturnValue(okAsync([]));
  settlementService.listPastMonths.mockReturnValue(okAsync([]));
  settlementService.getMonthTrips.mockReturnValue(okAsync(aMonthTrips()));
  const statementService = createFakeStatementService();
  const tripService = createFakeTripService();
  tripService.listTrips.mockReturnValue(okAsync([]));
  const weekService = createFakeWeekService();
  weekService.getTypicalWeek.mockReturnValue(okAsync([null, null, null, null, null]));
  weekService.listDayPlans.mockReturnValue(okAsync([]));
  weekService.getTodayPresence.mockReturnValue(
    okAsync({ colleagueCount: 0, unseatedColleagues: [] }),
  );
  const clock: Clock = { today: () => ok(aLocalDate(today)) };
  const services: ServiceContainer = {
    ...createFakeServices(clock, queryCacheStorage, authService),
    accountService,
    groupService,
    notificationService,
    profileService,
    settlementService,
    statementService,
    tripService,
    weekService,
  };

  return {
    accountService,
    authService,
    groupService,
    notificationService,
    profileService,
    queryCacheStorage,
    settlementService,
    statementService,
    tripService,
    weekService,
    wrapper: createStateWrapper(services),
  };
};
