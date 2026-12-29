import {
  TransferTone,
  type PaymentProgress,
  type TransferActionItem,
  type TransferItem,
  type TransferPartyItem,
} from './types';
import { ButtonVariant } from '../../components/Button';
import { formatMoney, FR } from '../../locales';
import { PaymentAction } from '../../state';
import {
  DomainErrorCode,
  SettlementErrorCode,
  TransferStatus,
  type SettlementError,
  type Transfer,
  type TransferParty,
} from '@taftafgo/domain/types';

/** What a transfer looks like to the user, before the answer being saved is taken into account. */
interface TransferSituation {
  status: string;
  tone: TransferTone;
  hint: string | null;
  actions: Pick<TransferActionItem, 'action' | 'label' | 'variant'>[];
}

const toPartyItem = (party: TransferParty): TransferPartyItem => ({
  name: party.isMe ? FR.group.me : (party.firstName ?? FR.today.formerMember),
  isMe: party.isMe,
});

/**
 * True when the transfer is still open, the user is one side of it and the other side deleted
 * their account: only a deleted account has no first name.
 */
const isToCloseAlone = (transfer: Transfer): boolean => {
  const { creditor, debtor } = transfer;
  if (transfer.status === TransferStatus.CONFIRMED) {
    return false;
  }

  return (
    (debtor.isMe && creditor.firstName === null) || (creditor.isMe && debtor.firstName === null)
  );
};

/**
 * What the user sees of a payment with a deleted account: nobody is left to answer, so they close
 * it alone, paid or not. The server confirms a payment declared to a deleted account at once.
 */
const getDeletedAccountSituation = (transfer: Transfer): TransferSituation => ({
  status: FR.balances.accountDeleted,
  tone: TransferTone.DUE,
  hint: null,
  actions: [
    {
      action: transfer.debtor.isMe ? PaymentAction.DECLARE : PaymentAction.CONFIRM,
      label: FR.balances.close,
      variant: ButtonVariant.TONAL,
    },
  ],
});

/** What the user sees of a payment they have to make. */
const getDebtorSituation = (transfer: Transfer, creditorName: string): TransferSituation => {
  if (transfer.status === TransferStatus.TO_PAY) {
    return {
      status: FR.balances.toPay,
      tone: TransferTone.DUE,
      hint: null,
      actions: [
        {
          action: PaymentAction.DECLARE,
          label: FR.balances.declare,
          variant: ButtonVariant.PRIMARY,
        },
      ],
    };
  }

  return {
    status: FR.balances.waitingForCreditor(creditorName),
    tone: TransferTone.WAITING,
    hint: null,
    actions: [
      { action: PaymentAction.CANCEL, label: FR.balances.cancel, variant: ButtonVariant.TEXT },
    ],
  };
};

/** What the user sees of a payment they expect. They may confirm cash nobody has declared. */
const getCreditorSituation = (transfer: Transfer, debtorName: string): TransferSituation => {
  if (transfer.status === TransferStatus.TO_PAY) {
    return {
      status: FR.balances.notPaidYet,
      tone: TransferTone.WAITING,
      hint: null,
      actions: [
        { action: PaymentAction.CONFIRM, label: FR.balances.confirm, variant: ButtonVariant.TONAL },
      ],
    };
  }

  return {
    status: FR.balances.declaredToMe(debtorName),
    tone: TransferTone.DUE,
    hint: FR.balances.checkAccount,
    actions: [
      { action: PaymentAction.CONFIRM, label: FR.balances.confirm, variant: ButtonVariant.PRIMARY },
      { action: PaymentAction.REFUSE, label: FR.balances.refuse, variant: ButtonVariant.DANGER },
    ],
  };
};

/** A transfer closed with a deleted account may never have been paid: it is not said settled. */
const getConfirmedLabel = (transfer: Transfer): string => {
  if (transfer.debtor.firstName === null || transfer.creditor.firstName === null) {
    return FR.balances.closed;
  }

  return FR.balances.confirmed;
};

/** Where a transfer between two other members stands. */
const getOthersLabel = (transfer: Transfer, creditorName: string): string => {
  if (transfer.status === TransferStatus.TO_PAY) {
    return FR.balances.notPaidYet;
  }
  if (transfer.creditor.firstName === null) {
    // Nobody is left to confirm it: the server closes it on its own within a day.
    return FR.balances.closingSoon;
  }

  return FR.balances.waitingForCreditor(creditorName);
};

const getSituation = (
  transfer: Transfer,
  debtorName: string,
  creditorName: string,
): TransferSituation => {
  if (transfer.status === TransferStatus.CONFIRMED) {
    return {
      status: getConfirmedLabel(transfer),
      tone: TransferTone.CONFIRMED,
      hint: null,
      actions: [],
    };
  }
  if (isToCloseAlone(transfer)) {
    return getDeletedAccountSituation(transfer);
  }
  if (transfer.debtor.isMe) {
    return getDebtorSituation(transfer, creditorName);
  }
  if (transfer.creditor.isMe) {
    return getCreditorSituation(transfer, debtorName);
  }

  return {
    status: getOthersLabel(transfer, creditorName),
    tone: TransferTone.WAITING,
    hint: null,
    actions: [],
  };
};

/** Why an answer about a payment was not saved, in words the user can act on. */
const toUpdateErrorMessage = (error: SettlementError): string => {
  switch (error.code) {
    case DomainErrorCode.OFFLINE:
      return FR.balances.offline;
    case SettlementErrorCode.TRANSFER_CONFIRMED:
      return FR.balances.alreadyConfirmed;
    case DomainErrorCode.NOT_FOUND:
      return FR.balances.notFound;
    default:
      return FR.balances.unexpected;
  }
};

/** How many transfers of a month are confirmed: « 1 sur 3 réglé » is read from it. */
export const countSettledTransfers = (transfers: readonly Transfer[]): number =>
  transfers.filter((t) => t.status === TransferStatus.CONFIRMED).length;

/**
 * A transfer as its card shows it. `progress` is the last answer of the user about a payment, null
 * when they gave none.
 */
export const toTransferItem = (
  transfer: Transfer,
  progress: PaymentProgress | null,
): TransferItem => {
  const debtor = toPartyItem(transfer.debtor);
  const creditor = toPartyItem(transfer.creditor);
  const amount = formatMoney(transfer.amountCents);
  const situation = getSituation(transfer, debtor.name, creditor.name);
  const isPending = progress?.isPending === true;
  const ownProgress = progress?.update.transferId === transfer.id ? progress : null;
  const error = ownProgress?.error ?? null;

  return {
    id: transfer.id,
    debtor,
    creditor,
    amount,
    accessibilityLabel: FR.balances.transferLabel(debtor.name, creditor.name, amount),
    status: situation.status,
    tone: situation.tone,
    hint: situation.hint,
    isToCloseAlone: isToCloseAlone(transfer),
    error: error === null ? null : toUpdateErrorMessage(error),
    // One answer at a time: the other buttons wait until this one is saved.
    actions: situation.actions.map((item) => {
      const isLoading = isPending && ownProgress?.update.action === item.action;

      return { ...item, isLoading, isDisabled: isPending && !isLoading };
    }),
  };
};

/** A transfer to read only: neither what to answer about it, nor what to check before answering. */
export const toReadOnlyTransferItem = (transfer: Transfer): TransferItem => ({
  ...toTransferItem(transfer, null),
  hint: null,
  actions: [],
});
