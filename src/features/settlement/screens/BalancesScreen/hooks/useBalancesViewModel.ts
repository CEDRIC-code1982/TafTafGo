import { useState } from 'react';

import { FR } from '../../../../../locales';
import {
  combineScreenStates,
  countPaymentsToHandle,
  hasPaymentToMake,
  mapScreenState,
  toScreenState,
  useClosedMonths,
  useOpenMonths,
  useUpdatePayment,
  type PaymentUpdate,
} from '../../../../../state';
import { toBalancesContent } from '../helper';
import type { BalancesViewModel, PaymentProgress } from '../types';

/**
 * Logic of the screen of the balances: where the user stands this month, and the transfers of the
 * closed months with what they can answer about each. `selectedGroupId` is the group to show for
 * someone in several.
 */
export const useBalancesViewModel = (selectedGroupId?: string): BalancesViewModel => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const openMonths = useOpenMonths();
  const closedMonths = useClosedMonths();
  const updatePayment = useUpdatePayment();

  // Every group always has its current month open: the open months name all of them.
  const currentMonths = (openMonths.data ?? []).filter((month) => month.isCurrent);
  // The first group stands in for no choice yet, or for a group the user has just left.
  const groupId = (currentMonths.find((m) => m.groupId === selectedGroupId) ?? currentMonths[0])
    ?.groupId;

  const getProgress = (): PaymentProgress | null => {
    if (updatePayment.variables === undefined) {
      return null;
    }

    return {
      update: updatePayment.variables,
      isPending: updatePayment.isPending,
      error: updatePayment.error,
    };
  };

  const state = mapScreenState(
    combineScreenStates(
      toScreenState(openMonths, () => false),
      toScreenState(closedMonths, () => false),
      (open, closed) => ({ open, closed }),
    ),
    (data) =>
      toBalancesContent(
        data.open.filter((month) => month.groupId === groupId),
        data.closed.filter((month) => month.groupId === groupId),
        getProgress(),
      ),
  );

  const groupOptions = currentMonths.map((month) => {
    const count = countPaymentsToHandle(
      (closedMonths.data ?? []).filter((closed) => closed.groupId === month.groupId),
    );

    return {
      id: month.groupId,
      name: count === 0 ? month.groupName : FR.balances.groupToHandle(month.groupName, count),
      isSelected: month.groupId === groupId,
    };
  });

  const handleRefresh = () => {
    // An answer being saved keeps its spinner: only an old message goes away.
    if (updatePayment.isError) {
      updatePayment.reset();
    }
    setIsRefreshing(true);
    Promise.all([openMonths.refetch(), closedMonths.refetch()])
      .finally(() => setIsRefreshing(false))
      .catch(() => undefined);
  };

  const handleUpdatePayment = (
    transferId: PaymentUpdate['transferId'],
    action: PaymentUpdate['action'],
  ) => updatePayment.mutate({ transferId, action });

  return {
    groups: groupOptions.length > 1 ? groupOptions : [],
    state,
    isRefreshing,
    isPaymentDue: hasPaymentToMake(
      (closedMonths.data ?? []).filter((month) => month.groupId === groupId),
    ),
    onRefresh: handleRefresh,
    onUpdatePayment: handleUpdatePayment,
  };
};
