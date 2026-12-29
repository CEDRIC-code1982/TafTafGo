import type { ButtonVariant } from '../../components/Button';
import type { PaymentAction, PaymentUpdate } from '../../state';
import type { SettlementError, TransferId } from '@taftafgo/domain/types';

/** How far a transfer is, for the colour of its status. */
export const TransferTone = {
  /** The user has to do something about it. */
  DUE: 'due',
  /** It waits for someone else, or concerns other members. */
  WAITING: 'waiting',
  CONFIRMED: 'confirmed',
} as const;
export type TransferTone = (typeof TransferTone)[keyof typeof TransferTone];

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

/** The last answer of the user about a transfer, while it is being saved or once it failed. */
export interface PaymentProgress {
  update: PaymentUpdate;
  isPending: boolean;
  error: SettlementError | null;
}
