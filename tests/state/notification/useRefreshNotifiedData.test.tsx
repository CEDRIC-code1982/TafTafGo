import { act, renderHook, waitFor } from '@testing-library/react-native';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { anOpenMonth } from '../../utils/settlementFixtures';
import {
  useClosedMonths,
  useDayPlans,
  useMonthTrips,
  useOpenMonths,
  useRefreshNotifiedData,
  useTrips,
} from '@/state';
import { NotificationScreen } from '@taftafgo/domain/types';

const TODAY = aLocalDate('2026-12-18');
const { groupId, month: DECEMBER } = anOpenMonth();

/** Everything a notification may be about, on screen and already read once. */
const renderData = async () => {
  const { settlementService, tripService, weekService, wrapper } = createAccountStateWrapper();
  const { result } = await renderHook(
    () => {
      useTrips({ from: TODAY, to: TODAY });
      useDayPlans({ from: TODAY, to: TODAY });
      useOpenMonths();
      useClosedMonths();
      useMonthTrips(groupId, DECEMBER);

      return useRefreshNotifiedData();
    },
    { wrapper },
  );
  const dayReads = [tripService.listTrips, weekService.listDayPlans];
  const monthReads = [
    settlementService.listOpenMonths,
    settlementService.listClosedMonths,
    settlementService.getMonthTrips,
  ];
  await waitFor(() => {
    for (const read of [...dayReads, ...monthReads]) {
      expect(read).toHaveBeenCalledTimes(1);
    }
  });

  return { dayReads, monthReads, result };
};

describe('useRefreshNotifiedData', () => {
  it('reads the trips and the day plans again for a notification about a day', async () => {
    const { dayReads, monthReads, result } = await renderData();

    await act(async () => result.current(NotificationScreen.DAY));

    await waitFor(() => {
      for (const read of dayReads) {
        expect(read).toHaveBeenCalledTimes(2);
      }
    });
    for (const read of monthReads) {
      expect(read).toHaveBeenCalledTimes(1);
    }
  });

  it('reads the months and their trips again for a notification about a payment', async () => {
    const { dayReads, monthReads, result } = await renderData();

    await act(async () => result.current(NotificationScreen.BALANCES));

    await waitFor(() => {
      for (const read of monthReads) {
        expect(read).toHaveBeenCalledTimes(2);
      }
    });
    for (const read of dayReads) {
      expect(read).toHaveBeenCalledTimes(1);
    }
  });
});
