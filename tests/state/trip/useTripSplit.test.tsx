import { renderHook } from '@testing-library/react-native';
import { err, ok } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aMoney, aParticipant } from '../../utils/tripFixtures';
import { useTripSplit } from '@/state';
import { TripErrorCode, type TripCostInput, type TripShare } from '@taftafgo/domain/types';

const LEA = aParticipant('lea', 'Léa').memberId;
const PAUL = aParticipant('paul', 'Paul').memberId;
const INPUT: TripCostInput = { priceCents: aMoney(800), driverId: LEA, passengerIds: [PAUL] };
const SHARES: TripShare[] = [
  { participantId: LEA, amountCents: aMoney(400) },
  { participantId: PAUL, amountCents: aMoney(400) },
];

describe('useTripSplit', () => {
  it('previews the shares of the people aboard', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.splitCost.mockReturnValue(ok(SHARES));

    const { result } = await renderHook(() => useTripSplit(INPUT), { wrapper });

    expect(result.current).toEqual(SHARES);
    expect(tripService.splitCost).toHaveBeenCalledWith(INPUT);
  });

  it('previews nothing while the trip is unknown', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useTripSplit(undefined), { wrapper });

    expect(result.current).toBeUndefined();
    expect(tripService.splitCost).not.toHaveBeenCalled();
  });

  it('previews nothing when these people cannot share the price', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.splitCost.mockReturnValue(err({ code: TripErrorCode.TOO_MANY_PARTICIPANTS }));

    const { result } = await renderHook(() => useTripSplit(INPUT), { wrapper });

    expect(result.current).toBeUndefined();
  });
});
