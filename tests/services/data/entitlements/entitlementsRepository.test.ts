import { createEntitlementsRepository } from '@/services/data/entitlements';
import { Feature, toGroupId } from '@taftafgo/domain/types';

describe('entitlementsRepository', () => {
  it('opens every feature for now', async () => {
    const entitlements = createEntitlementsRepository();

    const result = await entitlements.canUse(
      { kind: 'group', groupId: toGroupId('group-1')._unsafeUnwrap() },
      Feature.EMPLOYER_STATEMENT,
    );

    expect(result._unsafeUnwrap()).toBe(true);
  });
});
