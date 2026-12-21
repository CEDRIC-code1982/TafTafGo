import type { Env } from '../core/env';
import { createEntitlementsRepository } from './data/entitlements';
import { createGroupRepository } from './data/group';
import { createClockService } from './infra/clock';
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

/** Id of the device store that keeps the query cache between two launches. */
const QUERY_CACHE_STORE_ID = 'query-cache';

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

  return {
    clock: overrides.clock ?? createClockService(),
    entitlements: overrides.entitlements ?? createEntitlementsRepository(),
    groupService: createGroupService({ groupRepository }),
    tripService: createTripService(),
    queryCacheStorage:
      overrides.queryCacheStorage ?? createStorageService({ id: QUERY_CACHE_STORE_ID }),
  };
};
