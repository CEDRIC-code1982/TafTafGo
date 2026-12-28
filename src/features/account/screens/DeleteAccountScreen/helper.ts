import type { DeleteAccountContent, DepartureLine, GroupDepartureItem } from './types';
import { formatMoney, FR } from '../../../../locales';
import { BalanceDirection, type GroupDeparture } from '@taftafgo/domain/types';

/** The trips the deletion changes, the ones to come first. */
const toTripLines = (departure: GroupDeparture): DepartureLine[] => {
  const lines: DepartureLine[] = [];
  if (departure.upcomingTripCount > 0) {
    const text = FR.deleteAccount.upcomingTrips(departure.upcomingTripCount);
    lines.push({ id: 'upcoming_trips', text });
    lines.push({ id: 'passengers_notified', text: FR.deleteAccount.passengersNotified });
  }
  if (departure.freedSeatCount > 0) {
    lines.push({ id: 'freed_seats', text: FR.deleteAccount.freedSeats(departure.freedSeatCount) });
    // The server writes to the passengers of a cancelled car, not to the driver of a freed seat.
    lines.push({ id: 'warn_drivers', text: FR.deleteAccount.warnDrivers });
  }
  if (departure.pastTripCount > 0) {
    lines.push({ id: 'past_trips', text: FR.deleteAccount.pastTrips(departure.pastTripCount) });
  }

  return lines;
};

/** The money still pending: the open months, then the transfers of the closed ones. */
const toMoneyLines = (departure: GroupDeparture): DepartureLine[] => {
  const lines: DepartureLine[] = [];
  const openAmount = formatMoney(departure.openBalance.amountCents);
  if (departure.openBalance.direction === BalanceDirection.OWES) {
    lines.push({ id: 'open_balance', text: FR.deleteAccount.openBalanceOwes(openAmount) });
  }
  if (departure.openBalance.direction === BalanceDirection.IS_OWED) {
    lines.push({ id: 'open_balance', text: FR.deleteAccount.openBalanceIsOwed(openAmount) });
  }
  if (departure.owedCents > 0) {
    lines.push({ id: 'owed', text: FR.deleteAccount.owed(formatMoney(departure.owedCents)) });
  }
  if (departure.dueCents > 0) {
    lines.push({ id: 'due', text: FR.deleteAccount.due(formatMoney(departure.dueCents)) });
  }

  return lines;
};

const toSuccessorLines = (departure: GroupDeparture): DepartureLine[] => {
  if (departure.successor === null) {
    return [];
  }
  const { firstName } = departure.successor;
  const text =
    firstName === null ? FR.deleteAccount.unnamedSuccessor : FR.deleteAccount.successor(firstName);

  return [{ id: 'successor', text }];
};

const toLines = (departure: GroupDeparture): DepartureLine[] => {
  // Everything goes with the group: what happens to its trips and balances no longer matters.
  if (departure.isGroupErased) {
    return [{ id: 'group_erased', text: FR.deleteAccount.groupErased }];
  }
  const lines = [
    ...toTripLines(departure),
    ...toMoneyLines(departure),
    ...toSuccessorLines(departure),
  ];
  if (lines.length === 0) {
    return [{ id: 'nothing_pending', text: FR.deleteAccount.nothingPending }];
  }

  return lines;
};

const toGroupDepartureItem = (departure: GroupDeparture): GroupDepartureItem => ({
  id: departure.groupId,
  name: departure.groupName,
  lines: toLines(departure),
});

export const toDeleteAccountContent = (departures: GroupDeparture[]): DeleteAccountContent => ({
  groups: departures.map(toGroupDepartureItem),
});
