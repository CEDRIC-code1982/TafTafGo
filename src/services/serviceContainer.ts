import type { Env } from '../core/env';
import { createEntitlementsRepository } from './data/entitlements';
import { createGroupRepository } from './data/group';
import { createClockService } from './infra/clock';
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

/** Services exposed to the state layer. Implementations stay private to this file. */
export interface ServiceContainer {
  clock: Clock;
  entitlements: Entitlements;
  groupService: GroupService;
  tripService: TripService;
}

/** Fake ports for tests: each one given replaces its technical implementation. */
export interface ServiceOverrides {
  clock?: Clock;
  entitlements?: Entitlements;
  groupRepository?: GroupRepository;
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
  };
};
