import { aMoney } from './tripFixtures';
import { BalanceDirection, toGroupId, type GroupDeparture } from '@taftafgo/domain/types';

/** A group where nothing is pending. */
export const aGroupDeparture = (overrides: Partial<GroupDeparture> = {}): GroupDeparture => ({
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  groupName: 'Bureau',
  upcomingTripCount: 0,
  freedSeatCount: 0,
  pastTripCount: 0,
  openBalance: { direction: BalanceDirection.EVEN, amountCents: aMoney(0) },
  owedCents: aMoney(0),
  dueCents: aMoney(0),
  successor: null,
  isGroupErased: false,
  ...overrides,
});
