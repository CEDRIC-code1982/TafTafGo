import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useTripCandidates, useValidateTrip } from '@/state';
import { DomainErrorCode, type TripCandidate } from '@taftafgo/domain/types';

const TRIP = aTripOverview();
const PAUL: TripCandidate = {
  memberId: aParticipant('paul', 'Paul').memberId,
  firstName: 'Paul',
  isAvailable: true,
};

const useCandidatesAndValidate = () => ({
  candidates: useTripCandidates(TRIP.id),
  validate: useValidateTrip(),
});

describe('useTripCandidates', () => {
  it('gives the people the driver may count aboard', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listCandidates.mockReturnValue(okAsync([PAUL]));

    const { result } = await renderHook(() => useTripCandidates(TRIP.id), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([PAUL]));
    expect(tripService.listCandidates).toHaveBeenCalledWith(TRIP.id);
  });

  it('waits for a trip before it asks for candidates', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useTripCandidates(undefined), { wrapper });

    expect(result.current.data).toBeUndefined();
    expect(tripService.listCandidates).not.toHaveBeenCalled();
  });

  it('loads the candidates again once a trip has changed', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listCandidates.mockReturnValue(okAsync([PAUL]));
    tripService.validateTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useCandidatesAndValidate(), { wrapper });
    await waitFor(() => expect(result.current.candidates.data).toEqual([PAUL]));
    tripService.listCandidates.mockReturnValue(okAsync([]));
    await act(() =>
      result.current.validate.mutateAsync({ trip: TRIP, aboardIds: [PAUL.memberId] }),
    );

    await waitFor(() => expect(result.current.candidates.data).toEqual([]));
  });

  it('exposes the domain error', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listCandidates.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useTripCandidates(TRIP.id), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
