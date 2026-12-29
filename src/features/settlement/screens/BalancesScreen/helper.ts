import type { BalancesContent, ClosedMonthItem, OpenMonthItem } from './types';
import {
  formatClosingDay,
  formatMoney,
  formatMonth,
  formatMonthLabel,
  formatOfMonth,
  FR,
} from '../../../../locales';
import { countSettledTransfers, toTransferItem } from '../../helper';
import type { PaymentProgress } from '../../types';
import {
  BalanceDirection,
  type ClosedMonth,
  type LocalDate,
  type OpenMonth,
} from '@taftafgo/domain/types';

const INTRO_BY_DIRECTION: Record<BalanceDirection, string> = {
  [BalanceDirection.OWES]: FR.balances.owes,
  [BalanceDirection.IS_OWED]: FR.balances.isOwed,
  [BalanceDirection.EVEN]: FR.balances.even,
};

const toOpenMonthItem = (openMonth: OpenMonth, today: LocalDate | undefined): OpenMonthItem => {
  const { balance, isCurrent, month, toValidateCount, tripCount } = openMonth;
  const label = formatMonthLabel(month, today);
  const trips = tripCount === 0 ? FR.balances.noTrip : FR.balances.tripCount(tripCount);

  return {
    id: month,
    groupId: openMonth.groupId,
    title: isCurrent ? FR.balances.currentMonth(label) : FR.balances.monthToClose(label),
    intro: INTRO_BY_DIRECTION[balance.direction],
    amount: formatMoney(balance.amountCents),
    // The closing day of a past month is over: the closing only catches up.
    details: isCurrent
      ? FR.balances.frozenOn(trips, formatClosingDay(month))
      : FR.balances.frozenSoon(trips),
    pendingTrips: toValidateCount === 0 ? null : FR.balances.toValidate(toValidateCount),
    tripsLabel: tripCount === 0 ? null : FR.balances.seeTrips(formatOfMonth(month, today)),
  };
};

const toClosedMonthItem = (
  closedMonth: ClosedMonth,
  progress: PaymentProgress | null,
  today: LocalDate | undefined,
): ClosedMonthItem => {
  const { groupId, month, transfers } = closedMonth;
  const tripsLabel = FR.balances.seeTrips(formatOfMonth(month, today));
  if (transfers.length === 0) {
    return {
      id: month,
      groupId,
      title: formatMonthLabel(month, today),
      progress: null,
      transfers: [],
      tripsLabel,
    };
  }
  const settledCount = countSettledTransfers(transfers);
  const isSettled = settledCount === transfers.length;
  const name = formatMonth(month, today);

  return {
    id: month,
    groupId,
    title: isSettled ? FR.balances.settled(name) : FR.balances.toSettle(name),
    progress: FR.balances.settledCount(settledCount, transfers.length),
    transfers: transfers.map((transfer) => toTransferItem(transfer, progress)),
    tripsLabel,
  };
};

/**
 * The balances of one group as its screen shows them. `progress` is the last answer of the user
 * about a payment, null when they gave none. A month of another year than `today` has its year.
 */
export const toBalancesContent = (
  openMonths: readonly OpenMonth[],
  closedMonths: readonly ClosedMonth[],
  progress: PaymentProgress | null,
  today: LocalDate | undefined,
): BalancesContent => ({
  openMonths: openMonths.map((openMonth) => toOpenMonthItem(openMonth, today)),
  closedMonths: closedMonths.map((closedMonth) => toClosedMonthItem(closedMonth, progress, today)),
});
