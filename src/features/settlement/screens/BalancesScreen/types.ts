import type { GroupOption } from '../../../../components/GroupPicker';
import type { PaymentAction } from '../../../../state';
import type { ScreenState } from '../../../../types/screenState';
import type { TransferItem } from '../../types';
import type { GroupId, LocalMonth, SettlementError, TransferId } from '@taftafgo/domain/types';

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

/** What useBalancesViewModel hands to BalancesView. */
export interface BalancesViewModel {
  /** The groups to switch between, none when the user belongs to a single one. */
  groups: GroupOption[];
  state: ScreenState<BalancesContent, SettlementError>;
  /** True only while a pull-to-refresh loads the balances again. */
  isRefreshing: boolean;
  /** The group shown has a transfer the user still has to pay. */
  isPaymentDue: boolean;
  /** The group shown, once it has closed months which the screen does not show; null until then. */
  pastMonthsGroupId: GroupId | null;
  onRefresh: () => void;
  onUpdatePayment: (transferId: TransferId, action: PaymentAction) => void;
}
