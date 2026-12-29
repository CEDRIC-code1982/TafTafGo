import {
  PastMonthTone,
  type PastMonthItem,
  type PastMonthsContent,
  type PastYearItem,
} from './types';
import {
  formatMoney,
  formatMonthLabel,
  formatOfMonth,
  formatSignedMoney,
  FR,
} from '../../../../locales';
import { countSettledTransfers, toReadOnlyTransferItem } from '../../helper';
import {
  BalanceDirection,
  TransferStatus,
  type LocalDate,
  type MonthBalance,
  type PastMonth,
  type Transfer,
} from '@taftafgo/domain/types';

// The year of a local month: « 2026 ».
const YEAR_LENGTH = 4;

const STATUS_BY_TONE: Record<PastMonthTone, string> = {
  [PastMonthTone.DUE]: FR.pastMonths.toSettle,
  [PastMonthTone.SETTLED]: FR.pastMonths.settled,
  [PastMonthTone.NONE]: FR.pastMonths.nothingToSettle,
};

/** The status of a month is the one of my own transfers: the others settle at their own pace. */
const getTone = (transfers: readonly Transfer[]): PastMonthTone => {
  const mine = transfers.filter((t) => t.debtor.isMe || t.creditor.isMe);
  if (mine.length === 0) {
    return PastMonthTone.NONE;
  }

  return mine.every((t) => t.status === TransferStatus.CONFIRMED)
    ? PastMonthTone.SETTLED
    : PastMonthTone.DUE;
};

/** The balance in words, null when there was none: the sign alone would not be read aloud. */
const toSpokenBalance = (balance: MonthBalance): string | null => {
  const amount = formatMoney(balance.amountCents);
  switch (balance.direction) {
    case BalanceDirection.OWES:
      return FR.pastMonths.youOwed(amount);
    case BalanceDirection.IS_OWED:
      return FR.pastMonths.youWereOwed(amount);
    default:
      return null;
  }
};

const toPastMonthItem = (pastMonth: PastMonth, today: LocalDate | undefined): PastMonthItem => {
  const { balance, month, transfers, tripCount } = pastMonth;
  const tone = getTone(transfers);
  const status =
    tripCount === 0
      ? STATUS_BY_TONE[tone]
      : FR.pastMonths.withTrips(STATUS_BY_TONE[tone], FR.balances.tripCount(tripCount));
  const spokenParts = [formatMonthLabel(month, today), toSpokenBalance(balance), status];

  return {
    id: month,
    title: formatMonthLabel(month),
    amount: formatSignedMoney(balance.amountCents, balance.direction),
    status,
    tone,
    accessibilityLabel: spokenParts.filter((part) => part !== null).join(', '),
    progress:
      transfers.length === 0
        ? null
        : FR.balances.settledCount(countSettledTransfers(transfers), transfers.length),
    transfers: transfers.map(toReadOnlyTransferItem),
    isToSettle: tone === PastMonthTone.DUE,
    tripsLabel: tripCount === 0 ? null : FR.balances.seeTrips(formatOfMonth(month, today)),
  };
};

/**
 * The closed months of a group as their screen shows them, one block per year. The order is the
 * one of the server: newest first.
 */
export const toPastMonthsContent = (
  pastMonths: readonly PastMonth[],
  today: LocalDate | undefined,
): PastMonthsContent => {
  const years: PastYearItem[] = [];
  for (const pastMonth of pastMonths) {
    const year = pastMonth.month.slice(0, YEAR_LENGTH);
    const item = toPastMonthItem(pastMonth, today);
    const lastYear = years.at(-1);
    if (lastYear?.year === year) {
      lastYear.months.push(item);
    } else {
      years.push({ year, months: [item] });
    }
  }

  return { years };
};
