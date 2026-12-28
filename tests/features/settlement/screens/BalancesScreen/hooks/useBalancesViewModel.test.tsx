import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aClosedMonth, anOpenMonth, aTransfer } from '../../../../../utils/settlementFixtures';
import { useBalancesViewModel } from '@/features/settlement/screens/BalancesScreen/hooks/useBalancesViewModel';
import type { BalancesViewModel } from '@/features/settlement/screens/BalancesScreen/types';
import { FR } from '@/locales';
import { PaymentAction } from '@/state';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, toGroupId, TransferStatus } from '@taftafgo/domain/types';

const TRANSFER = aTransfer('transfer-1');
const OTHER_GROUP = {
  groupId: toGroupId('group-2')._unsafeUnwrap(),
  groupName: 'Les Couche-tard',
};

/** What the screen shows, or null until everything is loaded. */
const getContent = (viewModel: BalancesViewModel) => {
  if (viewModel.state.status !== ScreenStatus.READY) {
    return null;
  }

  return viewModel.state.data;
};

/** The view model of someone who has 8.01 EUR to pay in the first of their two groups. */
const renderTwoGroups = async (selectedGroupId?: string) => {
  const { settlementService, wrapper } = createAccountStateWrapper();
  settlementService.listOpenMonths.mockReturnValue(
    okAsync([anOpenMonth(), anOpenMonth({ ...OTHER_GROUP, tripCount: 7 })]),
  );
  settlementService.listClosedMonths.mockReturnValue(
    okAsync([aClosedMonth({ transfers: [TRANSFER] }), aClosedMonth(OTHER_GROUP)]),
  );
  const { result } = await renderHook(() => useBalancesViewModel(selectedGroupId), { wrapper });
  await waitFor(() => expect(getContent(result.current)).not.toBeNull());

  return { result, settlementService };
};

describe('useBalancesViewModel', () => {
  it('loads, then shows the months of the only group without any choice', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ transfers: [TRANSFER] })]),
    );

    const { result } = await renderHook(() => useBalancesViewModel(), { wrapper });

    await waitFor(() => expect(getContent(result.current)?.openMonths).toHaveLength(1));
    expect(getContent(result.current)?.closedMonths[0]?.transfers).toHaveLength(1);
    expect(result.current.groups).toEqual([]);
  });

  it('starts with the first group, and counts the payments to handle on its name', async () => {
    const { result } = await renderTwoGroups();

    expect(result.current.groups).toEqual([
      { id: 'group-1', name: FR.balances.groupToHandle('Les Lève-tôt', 1), isSelected: true },
      { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
    ]);
    expect(getContent(result.current)?.closedMonths[0]?.transfers).toHaveLength(1);
  });

  it('says whether the group on screen has a payment the user has to make', async () => {
    const withPayment = await renderTwoGroups('group-1');
    const withoutPayment = await renderTwoGroups('group-2');

    expect(withPayment.result.current.isPaymentDue).toBe(true);
    expect(withoutPayment.result.current.isPaymentDue).toBe(false);
  });

  it('shows only the months of the selected group', async () => {
    const { result } = await renderTwoGroups('group-2');

    expect(result.current.groups.map((group) => group.isSelected)).toEqual([false, true]);
    expect(getContent(result.current)?.openMonths).toHaveLength(1);
    expect(getContent(result.current)?.closedMonths[0]?.transfers).toEqual([]);
  });

  it('comes back to the first group when the selected one is gone', async () => {
    const { result } = await renderTwoGroups('group-9');

    expect(result.current.groups.map((group) => group.isSelected)).toEqual([true, false]);
  });

  it('exposes the error when the transfers cannot be loaded', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
    settlementService.listClosedMonths.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useBalancesViewModel(), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
  });

  it('saves the answer, then shows the transfer as the server has it', async () => {
    const { result, settlementService } = await renderTwoGroups();
    settlementService.declarePayment.mockReturnValue(okAsync(undefined));
    const declared = aTransfer('transfer-1', { status: TransferStatus.DECLARED });
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ transfers: [declared] })]),
    );

    await act(async () => {
      result.current.onUpdatePayment(TRANSFER.id, PaymentAction.DECLARE);
    });

    expect(settlementService.declarePayment).toHaveBeenCalledWith(TRANSFER.id);
    await waitFor(() =>
      expect(getContent(result.current)?.closedMonths[0]?.transfers[0]?.status).toBe(
        FR.balances.waitingForCreditor('Léa'),
      ),
    );
  });

  it('explains an answer that was not saved, until the next refresh', async () => {
    const { result, settlementService } = await renderTwoGroups();
    settlementService.declarePayment.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    const getError = () => getContent(result.current)?.closedMonths[0]?.transfers[0]?.error;

    await act(async () => {
      result.current.onUpdatePayment(TRANSFER.id, PaymentAction.DECLARE);
    });
    await waitFor(() => expect(getError()).toBe(FR.balances.offline));
    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(getError()).toBeNull());
  });

  it('loads both the open and the closed months again on refresh', async () => {
    const { result, settlementService } = await renderTwoGroups();

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    expect(settlementService.listOpenMonths).toHaveBeenCalledTimes(2);
    expect(settlementService.listClosedMonths).toHaveBeenCalledTimes(2);
  });
});
