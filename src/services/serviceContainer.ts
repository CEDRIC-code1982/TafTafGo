import { Platform } from 'react-native';

import { SIGN_IN_REDIRECT_URL } from '../core/deepLinks';
import type { Env } from '../core/env';
import { FR } from '../locales';
import { createAccountRepository } from './data/account';
import { createAuthRepository } from './data/auth';
import { createDeviceIdentity } from './data/device';
import { createEntitlementsRepository } from './data/entitlements';
import { createGroupRepository } from './data/group';
import {
  createNotificationMemory,
  createPhoneRepository,
  createPushNotifications,
  createUnsupportedPushNotifications,
  PhonePlatform,
} from './data/notification';
import { createProfileRepository } from './data/profile';
import { createSettlementRepository } from './data/settlement';
import { createStatementPublisher } from './data/statement';
import { createTripRepository } from './data/trip';
import { createWeekRepository } from './data/week';
import { createClockService } from './infra/clock';
import { createCryptoService } from './infra/crypto';
import { createFileSystemService } from './infra/fileSystem';
import {
  ChannelImportance,
  createNotificationsService,
  type NotificationChannel,
} from './infra/notifications';
import { createPrintService } from './infra/print';
import { createSecureStoreService } from './infra/secureStore';
import { createSharingService } from './infra/sharing';
import { createStorageService, type StorageService } from './infra/storage';
import { createSupabaseService, type SupabaseService } from './infra/supabase';
import {
  createAccountService,
  createAuthService,
  createGroupService,
  createNotificationService,
  createProfileService,
  createSettlementService,
  createStatementService,
  createTripService,
  createWeekService,
  type AccountRepository,
  type AccountService,
  type AuthRepository,
  type AuthService,
  type Clock,
  type DeviceIdentity,
  type Entitlements,
  type GroupRepository,
  type GroupService,
  type NotificationMemory,
  type NotificationService,
  type PhoneRepository,
  type ProfileRepository,
  type ProfileService,
  type PushNotifications,
  type SettlementRepository,
  type SettlementService,
  type StatementPublisher,
  type StatementService,
  type TripRepository,
  type TripService,
  type WeekRepository,
  type WeekService,
} from '@taftafgo/domain';

export type { StorageService } from './infra/storage';

/**
 * Id of the device store that keeps the query cache between two launches. Not the 'query-cache'
 * of the first, unencrypted version: an encrypted store cannot open a file written in clear.
 */
const QUERY_CACHE_STORE_ID = 'encrypted-query-cache';

/** Name, in the keychain, of the AES-256 key of the query cache store. */
const QUERY_CACHE_KEY_NAME = 'query-cache-key';

/** Id of the device store that keeps the session and the sign-in proof between two launches. */
const SESSION_STORE_ID = 'encrypted-session';

/** Name, in the keychain, of the AES-256 key of the session store. */
const SESSION_KEY_NAME = 'session-key';

/** Id of the device store that remembers the address given to the server for this phone. */
const NOTIFICATION_STORE_ID = 'encrypted-notifications';

/** Name, in the keychain, of the AES-256 key of the notification store. */
const NOTIFICATION_KEY_NAME = 'notifications-key';

/**
 * The Android channels, with the ids the server puts in its messages. A trip that changes
 * concerns the day itself: it shows over the screen in use. A payment can wait.
 */
const NOTIFICATION_CHANNELS: readonly NotificationChannel[] = [
  { id: 'trips', name: FR.notifications.tripsChannel, importance: ChannelImportance.HIGH },
  {
    id: 'settlements',
    name: FR.notifications.settlementsChannel,
    importance: ChannelImportance.DEFAULT,
  },
];

/** 16 random bytes written as 32 hex digits: the 32-byte string an AES-256 store needs. */
const ENCRYPTION_KEY_BYTES = 16;

/**
 * The one place that says which phones receive notifications: Android only for now, since the
 * app has no Apple push certificate yet.
 */
const createPlatformPushNotifications = (): PushNotifications => {
  if (Platform.OS !== 'android') {
    return createUnsupportedPushNotifications();
  }

  return createPushNotifications({
    notificationsService: createNotificationsService({ channels: NOTIFICATION_CHANNELS }),
  });
};

/** Services exposed to the state layer. Implementations stay private to this file. */
export interface ServiceContainer {
  accountService: AccountService;
  authService: AuthService;
  clock: Clock;
  entitlements: Entitlements;
  groupService: GroupService;
  notificationService: NotificationService;
  profileService: ProfileService;
  settlementService: SettlementService;
  statementService: StatementService;
  tripService: TripService;
  weekService: WeekService;
  /** Device store where the state layer keeps the query cache, to show it offline. */
  queryCacheStorage: StorageService;
}

/** Fake ports for tests: each one given replaces its technical implementation. */
export interface ServiceOverrides {
  accountRepository?: AccountRepository;
  authRepository?: AuthRepository;
  clock?: Clock;
  deviceIdentity?: DeviceIdentity;
  entitlements?: Entitlements;
  groupRepository?: GroupRepository;
  notificationMemory?: NotificationMemory;
  phoneRepository?: PhoneRepository;
  profileRepository?: ProfileRepository;
  pushNotifications?: PushNotifications;
  queryCacheStorage?: StorageService;
  settlementRepository?: SettlementRepository;
  statementPublisher?: StatementPublisher;
  tripRepository?: TripRepository;
  weekRepository?: WeekRepository;
}

export interface ServiceContainerParams {
  env: Env;
  overrides?: ServiceOverrides;
}

/**
 * The only place where domain ports are wired to their technical implementations.
 * Called once at startup (see src/bootstrap.ts).
 */
export const createServiceContainer = (params: ServiceContainerParams): ServiceContainer => {
  const overrides = params.overrides ?? {};
  const cryptoService = createCryptoService();
  const secureStoreService = createSecureStoreService();

  // Personal data is encrypted on disk, with a key created on first launch and kept in the
  // keychain. The store is opened on first use.
  const createEncryptedStorage = (id: string, keyName: string): StorageService =>
    createStorageService({
      id,
      readEncryptionKey: () =>
        secureStoreService.readOrCreateSecret(keyName, () =>
          cryptoService.randomHex(ENCRYPTION_KEY_BYTES),
        ),
    });

  // The Supabase client is built once, and only when a repository needs it, so that a test
  // giving every fake port never touches it.
  let supabaseService: SupabaseService | null = null;
  const getSupabaseService = (): SupabaseService => {
    if (supabaseService === null) {
      // supabase-js reads crypto.subtle when it signs in: the native module stands in for it.
      // Should the install fail, the library falls back to its "plain" PKCE challenge, which
      // still signs in: the error is not worth stopping the app for.
      cryptoService.installWebCrypto();
    }
    supabaseService ??= createSupabaseService({
      url: params.env.supabaseUrl,
      publishableKey: params.env.supabasePublishableKey,
      sessionStorage: createEncryptedStorage(SESSION_STORE_ID, SESSION_KEY_NAME),
    });

    return supabaseService;
  };

  const accountRepository =
    overrides.accountRepository ??
    createAccountRepository({ supabaseService: getSupabaseService() });
  const authRepository =
    overrides.authRepository ??
    createAuthRepository({
      supabaseService: getSupabaseService(),
      redirectUrl: SIGN_IN_REDIRECT_URL,
    });
  const groupRepository =
    overrides.groupRepository ?? createGroupRepository({ supabaseService: getSupabaseService() });
  const notificationMemory =
    overrides.notificationMemory ??
    createNotificationMemory({
      storageService: createEncryptedStorage(NOTIFICATION_STORE_ID, NOTIFICATION_KEY_NAME),
    });
  const phoneRepository =
    overrides.phoneRepository ??
    createPhoneRepository({
      platform: Platform.OS === 'ios' ? PhonePlatform.IOS : PhonePlatform.ANDROID,
      supabaseService: getSupabaseService(),
    });
  const profileRepository =
    overrides.profileRepository ??
    createProfileRepository({ supabaseService: getSupabaseService() });
  const settlementRepository =
    overrides.settlementRepository ??
    createSettlementRepository({ supabaseService: getSupabaseService() });
  const statementPublisher =
    overrides.statementPublisher ??
    createStatementPublisher({
      fileSystemService: createFileSystemService(),
      printService: createPrintService(),
      sharingService: createSharingService(),
    });
  const tripRepository =
    overrides.tripRepository ?? createTripRepository({ supabaseService: getSupabaseService() });
  const weekRepository =
    overrides.weekRepository ?? createWeekRepository({ supabaseService: getSupabaseService() });
  const deviceIdentity =
    overrides.deviceIdentity ?? createDeviceIdentity({ cryptoService, secureStoreService });
  const clock = overrides.clock ?? createClockService();
  const entitlements = overrides.entitlements ?? createEntitlementsRepository();

  return {
    accountService: createAccountService({ accountRepository }),
    authService: createAuthService({ authRepository }),
    clock,
    entitlements,
    groupService: createGroupService({ groupRepository, deviceIdentity }),
    notificationService: createNotificationService({
      notificationMemory,
      phoneRepository,
      pushNotifications: overrides.pushNotifications ?? createPlatformPushNotifications(),
    }),
    profileService: createProfileService({ profileRepository }),
    settlementService: createSettlementService({ settlementRepository }),
    statementService: createStatementService({
      clock,
      entitlements,
      settlementRepository,
      statementPublisher,
    }),
    tripService: createTripService({ tripRepository }),
    weekService: createWeekService({ weekRepository }),
    queryCacheStorage:
      overrides.queryCacheStorage ??
      createEncryptedStorage(QUERY_CACHE_STORE_ID, QUERY_CACHE_KEY_NAME),
  };
};
