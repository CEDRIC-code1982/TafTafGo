/**
 * Runs the domain outside the app, the way a Supabase Edge Function would: the
 * CI executes it with Deno to prove the package needs neither React Native,
 * Expo nor Node. It throws, and so exits with an error, if the split is wrong.
 */
import { errAsync, Result } from 'neverthrow';

import { createTripService, DomainErrorCode, toMemberId, toMoney } from '../src';

// 8.00 EUR for three: each passenger pays 2.67 EUR, the driver absorbs the gap.
const EXPECTED_AMOUNTS = '266,267,267';

// The split reads no trip: a repository that answers nothing is enough.
const answerNothing = () => errAsync({ code: DomainErrorCode.UNEXPECTED });
const tripService = createTripService({
  tripRepository: {
    listBetween: answerNothing,
    join: answerNothing,
    leave: answerNothing,
    create: answerNothing,
    update: answerNothing,
    cancel: answerNothing,
    validate: answerNothing,
    listCandidates: answerNothing,
  },
});

const amounts = Result.combine([
  toMoney(800),
  toMemberId('driver'),
  toMemberId('passenger-1'),
  toMemberId('passenger-2'),
])
  .andThen(([priceCents, driverId, firstPassengerId, secondPassengerId]) =>
    tripService.splitCost({
      priceCents,
      driverId,
      passengerIds: [firstPassengerId, secondPassengerId],
    }),
  )
  .map((shares) => shares.map((share) => share.amountCents).join(','));

if (amounts.isErr() || amounts.value !== EXPECTED_AMOUNTS) {
  throw new Error(`splitCost gave ${JSON.stringify(amounts)} instead of ${EXPECTED_AMOUNTS}`);
}
