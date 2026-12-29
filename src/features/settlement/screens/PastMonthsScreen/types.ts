import type { ScreenState } from '../../../../types/screenState';
import type { TransferItem } from '../../types';
import type { LocalMonth, SettlementError } from '@taftafgo/domain/types';

/** How far my own transfers of a month are, for the colour of its status. */
export const PastMonthTone = {
  /** One of my transfers is still open. */
  DUE: 'due',
  SETTLED: 'settled',
  /** I had nothing to pay nor to receive. */
  NONE: 'none',
} as const;
export type PastMonthTone = (typeof PastMonthTone)[keyof typeof PastMonthTone];

/** One closed month, ready to display. */
export interface PastMonthItem {
  id: LocalMonth;
  /** The month alone: the separator above gives its year. */
  title: string;
  /** My signed balance: « −8,01 € » when I owed it. */
  amount: string;
  /** Where my own transfers are, then how many trips I had. */
  status: string;
  tone: PastMonthTone;
  /** The whole line for a screen reader, which reads neither the sign nor the separator above. */
  accessibilityLabel: string;
  /** How far the whole group is, null when the month had no transfer. */
  progress: string | null;
  transfers: TransferItem[];
  /** True when one of my transfers is still open: it is settled from the balances. */
  isToSettle: boolean;
  /** The button to my trips of the month, null when I had none. */
  tripsLabel: string | null;
}

export interface PastYearItem {
  year: string;
  months: PastMonthItem[];
}

export interface PastMonthsContent {
  years: PastYearItem[];
}

/** What the ViewModel prepares for the View. */
export interface PastMonthsViewModel {
  /** The group the months belong to, null for someone in only one. */
  groupName: string | null;
  state: ScreenState<PastMonthsContent, SettlementError>;
}
