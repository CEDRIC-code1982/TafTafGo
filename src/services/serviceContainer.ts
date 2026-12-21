import type { Env } from '../core/env';
import { createEntitlementsRepository } from './data/entitlements';
import { createGroupRepository } from './data/group';
import { createClockService } from './infra/clock';
import { createCryptoService } from './infra/crypto';
import { createSecureStoreService } from './infra/secureStore';
import { createStorageService, type StorageService } from './infra/storage';
import { createSupabaseService } from './infra/supabase';
import {
  createGroupService,
  createTripService,
  type Clock,
  type Entitlements,
  type GroupRepository,
  type GroupService,
  type TripService,
} from '@taftafgo/domain';

export type { StorageService } from './infra/storage';

/**
 * Id of the device store that keeps the query cache between two launches. Not the 'query-cache'
 * of the first, unencrypted version: an encrypted store cannot open a file written in clear.
 */
const QUERY_CACHE_STORE_ID = 'encrypted-query-cache';

/** Name, in the keychain, of the AES-256 key of the query cache store. */
const QUERY_CACHE_KEY_NAME = 'query-cache-key';

/** 16 random bytes written as 32 hex digits: the 32-byte string an AES-256 store needs. */
const QUERY_CACHE_KEY_BYTES = 16;

/** Services exposed to the state layer. Implementations stay private to this file. */
export interface ServiceContainer {
  clock: Clock;
  entitlements: Entitlements;
  groupService: GroupService;
  tripService: TripService;
  /** Device store where the state layer keeps the query cache, to show it offline. */
  queryCacheStorage: StorageService;
}

/** Fake ports for tests: each one given replaces its technical implementation. */
export interface ServiceOverrides {
  clock?: Clock;
  entitlements?: Entitlements;
  groupRepository?: GroupRepository;
  queryCacheStorage?: StorageService;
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

  // The Supabase client is only built when a repository needs it, so that a
  // test giving every fake port never touches it.
  const createGroupRepositoryOverSupabase = () =>
    createGroupRepository({
      supabaseService: createSupabaseService({
        url: params.env.supabaseUrl,
        publishableKey: params.env.supabasePublishableKey,
      }),
    });

  const groupRepository = overrides.groupRepository ?? createGroupRepositoryOverSupabase();

  // The query cache holds personal data: it is encrypted on disk, with a key created on first
  // launch and kept in the keychain.
  const createQueryCacheStorage = (): StorageService => {
    const cryptoService = createCryptoService();
    const secureStoreService = createSecureStoreService();

    return createStorageService({
      id: QUERY_CACHE_STORE_ID,
      readEncryptionKey: () =>
        secureStoreService.readOrCreateSecret(QUERY_CACHE_KEY_NAME, () =>
          cryptoService.randomHex(QUERY_CACHE_KEY_BYTES),
        ),
    });
  };

  return {
    clock: overrides.clock ?? createClockService(),
    entitlements: overrides.entitlements ?? createEntitlementsRepository(),
    groupService: createGroupService({ groupRepository }),
    tripService: createTripService(),
    queryCacheStorage: overrides.queryCacheStorage ?? createQueryCacheStorage(),
  };
};
