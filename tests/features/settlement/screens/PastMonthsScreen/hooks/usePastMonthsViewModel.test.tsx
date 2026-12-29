import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMonth, anOpenMonth, aPastMonth } from '../../../../../utils/settlementFixtures';
import { toPastMonthsContent } from '@/features/settlement/screens/PastMonthsScreen/helper';
import { usePastMonthsViewModel } from '@/features/settlement/screens/PastMonthsScreen/hooks/usePastMonthsViewModel';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, toGroupId } from '@taftafgo/domain/types';

const { groupId } = anOpenMonth();
const OTHER_MONTH = anOpenMonth({
  groupId: toGroupId('group-2')._unsafeUnwrap(),
  groupName: 'Les Couche-tard',
});

describe('usePastMonthsViewModel', () => {
  it('prepares the past months of the group, with the year of those of another year', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper('2027-01-04');
    settlementService.listPastMonths.mockReturnValue(okAsync([aPastMonth()]));

    const { result } = await renderHook(() => usePastMonthsViewModel(groupId), { wrapper });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.READY,
        data: toPastMonthsContent([aPastMonth()], aLocalDate('2027-01-04')),
      }),
    );
    expect(settlementService.listPastMonths).toHaveBeenCalledWith(groupId);
  });

  it('names the group only to a user of several groups', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth(), OTHER_MONTH]));

    const { result } = await renderHook(() => usePastMonthsViewModel(OTHER_MONTH.groupId), {
      wrapper,
    });

    await waitFor(() => expect(result.current.groupName).toBe('Les Couche-tard'));
  });

  it('does not take a month left to close for another group', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const toClose = anOpenMonth({ isCurrent: false, month: aMonth('2026-11-01') });
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth(), toClose]));

    const { result } = await renderHook(() => usePastMonthsViewModel(groupId), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.EMPTY));
    expect(result.current.groupName).toBeNull();
  });

  it('shows the error of the history', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listPastMonths.mockReturnValue(
      errAsync({ code: DomainErrorCode.UNEXPECTED }),
    );

    const { result } = await renderHook(() => usePastMonthsViewModel(groupId), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
  });
});
