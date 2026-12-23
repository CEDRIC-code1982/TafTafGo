import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useJoinTrip, useTodayPresence } from '@/state';
import { DomainErrorCode, type Presence } from '@taftafgo/domain/types';

const TODAY = aLocalDate('2026-12-18');
const TRIP = aTripOverview();
const NORA_WITHOUT_SEAT: Presence = {
  colleagueCount: 7,
  unseatedColleagues: [{ memberId: aParticipant('nora', 'Nora').memberId, firstName: 'Nora' }],
};
const EVERYONE_SEATED: Presence = { colleagueCount: 7, unseatedColleagues: [] };

const usePresenceAndJoin = () => ({ presence: useTodayPresence(TODAY), join: useJoinTrip() });

describe('useTodayPresence', () => {
  it('gives who is at the office today', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.getTodayPresence.mockReturnValue(okAsync(NORA_WITHOUT_SEAT));

    const { result } = await renderHook(() => useTodayPresence(TODAY), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(NORA_WITHOUT_SEAT));
  });

  it('waits for the day before it asks for the presence', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useTodayPresence(undefined), { wrapper });

    expect(result.current.data).toBeUndefined();
    expect(weekService.getTodayPresence).not.toHaveBeenCalled();
  });

  it('loads the presence again once a trip has changed', async () => {
    const { tripService, weekService, wrapper } = createAccountStateWrapper();
    weekService.getTodayPresence.mockReturnValue(okAsync(NORA_WITHOUT_SEAT));
    tripService.joinTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => usePresenceAndJoin(), { wrapper });
    await waitFor(() => expect(result.current.presence.data).toEqual(NORA_WITHOUT_SEAT));
    weekService.getTodayPresence.mockReturnValue(okAsync(EVERYONE_SEATED));
    await act(() =>
      result.current.join.mutateAsync({ tripId: TRIP.id, priceCents: TRIP.priceCents }),
    );

    await waitFor(() => expect(result.current.presence.data).toEqual(EVERYONE_SEATED));
  });

  it('exposes the domain error', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.getTodayPresence.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useTodayPresence(TODAY), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
