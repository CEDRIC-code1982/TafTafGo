import { okAsync } from 'neverthrow';

import type { Entitlements } from '@taftafgo/domain/types';

/**
 * Every feature is open for now. The port exists so that a paid offer, if one
 * ever comes, is a matter of this implementation (and of private.can_use on
 * the server) rather than of the screens.
 */
export const createEntitlementsRepository = (): Entitlements => ({
  canUse: () => okAsync(true),
});
