import type { ButtonVariant } from '../../../../components/Button';
import type { GroupOption } from '../../../../components/GroupPicker';
import type { PaymentAction, PaymentUpdate } from '../../../../state';
import type { ScreenState } from '../../../../types/screenState';
import type { GroupId, LocalMonth, SettlementError, TransferId } from '@taftafgo/domain/types';

/** How far a transfer is, for the colour of its status. */
export const TransferTone = {
  /** The user has to do something about it. */
  DUE: 'due',
  /** It waits for someone else, or concerns other members. */
  WAITING: 'waiting',
  CONFIRMED: 'confirmed',
} as const;
export type TransferTone = (typeof TransferTone)[keyof typeof TransferTone];

/** A month not closed yet, ready to display. */
export interface OpenMonthItem {
  /** The month itself, « 2026-12 »: a group has it only once. */
  id: LocalMonth;
  groupId: GroupId;
  /** « Décembre · en cours ». */
  title: string;
  /** « Si on clôturait aujourd’hui, tu devrais ». */
  intro: string;
  amount: string;
  /** « 12 trajets · montants figés à la clôture du 1er janvier ». */
  details: string;
  /** The trips which do not count yet, null when every past trip is validated. */
  pendingTrips: string | null;
  /** « Voir mes trajets de décembre », null when there is none to see. */
  tripsLabel: string | null;
}

/** What the user can say about a transfer, as a button. */
export interface TransferActionItem {
  action: PaymentAction;
  label: string;
  variant: ButtonVariant;
  isLoading: boolean;
  isDisabled: boolean;
}

export interface TransferPartyItem {
  /** The first name, « Toi » for the user, « Ancien membre » once the account is deleted. */
  name: string;
  isMe: boolean;
}

/** One transfer of a closed month, ready to display. */
export interface TransferItem {
  id: TransferId;
  debtor: TransferPartyItem;
  creditor: TransferPartyItem;
  amount: string;
  /** Who pays whom and how much, for a screen reader: the card only draws an arrow. */
  accessibilityLabel: string;
  status: string;
  tone: TransferTone;
  /** What to check before answering, null when there is nothing to add. */
  hint: string | null;
  /** The other person deleted their account: the user closes the transfer alone, paid or not. */
  isToCloseAlone: boolean;
  /** Why the last answer of the user was not saved, null when there is nothing to say. */
  error: string | null;
  actions: TransferActionItem[];
}

/** A closed month and its transfers, ready to display. */
export interface ClosedMonthItem {
  /** The month itself, « 2026-11 »: a group has it only once. */
  id: LocalMonth;
  groupId: GroupId;
  /** « À régler · novembre », « Réglé · novembre » once everything is confirmed. */
  title: string;
  /** « 1 sur 3 réglé », null when the month had no transfer. */
  progress: string | null;
  transfers: TransferItem[];
  /** « Voir mes trajets de novembre ». */
  tripsLabel: string;
}

/** What the screen of the balances shows once loaded, ready to display. */
export interface BalancesContent {
  openMonths: OpenMonthItem[];
  closedMonths: ClosedMonthItem[];
}

/** The last answer of the user about a transfer, while it is being saved or once it failed. */
export interface PaymentProgress {
  update: PaymentUpdate;
  isPending: boolean;
  error: SettlementError | null;
}

/** What useBalancesViewModel hands to BalancesView. */
export interface BalancesViewModel {
  /** The groups to switch between, none when the user belongs to a single one. */
  groups: GroupOption[];
  state: ScreenState<BalancesContent, SettlementError>;
  /** True only while a pull-to-refresh loads the balances again. */
  isRefreshing: boolean;
  /** The group shown has a transfer the user still has to pay. */
  isPaymentDue: boolean;
  onRefresh: () => void;
  onUpdatePayment: (transferId: TransferId, action: PaymentAction) => void;
}
