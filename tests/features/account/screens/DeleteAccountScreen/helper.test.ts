import { aGroupDeparture } from '../../../../utils/accountFixtures';
import { aMoney } from '../../../../utils/tripFixtures';
import { toDeleteAccountContent } from '@/features/account/screens/DeleteAccountScreen/helper';
import { formatMoney, FR } from '@/locales';
import {
  BalanceDirection,
  toGroupId,
  toMemberId,
  type GroupDeparture,
} from '@taftafgo/domain/types';

const PAUL_ID = toMemberId('paul')._unsafeUnwrap();

const getLines = (overrides: Partial<GroupDeparture>) =>
  toDeleteAccountContent([aGroupDeparture(overrides)]).groups[0]?.lines;

describe('toDeleteAccountContent', () => {
  it('has no group for an account without one', () => {
    expect(toDeleteAccountContent([])).toEqual({ groups: [] });
  });

  it('keeps each group apart, in the order of the server', () => {
    const content = toDeleteAccountContent([
      aGroupDeparture(),
      aGroupDeparture({ groupId: toGroupId('group-2')._unsafeUnwrap(), groupName: 'Gare' }),
    ]);

    expect(content.groups).toMatchObject([
      { id: 'group-1', name: 'Bureau' },
      { id: 'group-2', name: 'Gare' },
    ]);
  });

  it('says so when nothing is pending', () => {
    expect(getLines({})).toEqual([
      { id: 'nothing_pending', text: FR.deleteAccount.nothingPending },
    ]);
  });

  it('says who is notified and who has to be warned about the trips to come', () => {
    expect(getLines({ upcomingTripCount: 2, freedSeatCount: 3 })).toEqual([
      { id: 'upcoming_trips', text: FR.deleteAccount.upcomingTrips(2) },
      { id: 'passengers_notified', text: FR.deleteAccount.passengersNotified },
      { id: 'freed_seats', text: FR.deleteAccount.freedSeats(3) },
      { id: 'warn_drivers', text: FR.deleteAccount.warnDrivers },
    ]);
  });

  it('asks to warn the drivers about a freed seat alone', () => {
    expect(getLines({ freedSeatCount: 1 })).toEqual([
      { id: 'freed_seats', text: FR.deleteAccount.freedSeats(1) },
      { id: 'warn_drivers', text: FR.deleteAccount.warnDrivers },
    ]);
  });

  it('has no driver to warn when only cars are cancelled', () => {
    expect(getLines({ upcomingTripCount: 1 })).toEqual([
      { id: 'upcoming_trips', text: FR.deleteAccount.upcomingTrips(1) },
      { id: 'passengers_notified', text: FR.deleteAccount.passengersNotified },
    ]);
  });

  it('has nobody to warn about past trips', () => {
    expect(getLines({ pastTripCount: 1 })).toEqual([
      { id: 'past_trips', text: FR.deleteAccount.pastTrips(1) },
    ]);
  });

  it('gives the balance the user owes', () => {
    const openBalance = { direction: BalanceDirection.OWES, amountCents: aMoney(533) };

    expect(getLines({ openBalance })).toEqual([
      { id: 'open_balance', text: FR.deleteAccount.openBalanceOwes(formatMoney(aMoney(533))) },
    ]);
  });

  it('gives the balance the user is owed', () => {
    const openBalance = { direction: BalanceDirection.IS_OWED, amountCents: aMoney(533) };

    expect(getLines({ openBalance })).toEqual([
      { id: 'open_balance', text: FR.deleteAccount.openBalanceIsOwed(formatMoney(aMoney(533))) },
    ]);
  });

  it('gives the transfers of the closed months, to pay and to receive', () => {
    expect(getLines({ owedCents: aMoney(1200), dueCents: aMoney(801) })).toEqual([
      { id: 'owed', text: FR.deleteAccount.owed(formatMoney(aMoney(1200))) },
      { id: 'due', text: FR.deleteAccount.due(formatMoney(aMoney(801))) },
    ]);
  });

  it('names who becomes admin', () => {
    expect(getLines({ successor: { memberId: PAUL_ID, firstName: 'Paul' } })).toEqual([
      { id: 'successor', text: FR.deleteAccount.successor('Paul') },
    ]);
  });

  it('announces an admin who has not given a first name yet', () => {
    expect(getLines({ successor: { memberId: PAUL_ID, firstName: null } })).toEqual([
      { id: 'successor', text: FR.deleteAccount.unnamedSuccessor },
    ]);
  });

  it('only says that the group is erased when it is', () => {
    expect(
      getLines({ isGroupErased: true, upcomingTripCount: 2, owedCents: aMoney(1200) }),
    ).toEqual([{ id: 'group_erased', text: FR.deleteAccount.groupErased }]);
  });
});
