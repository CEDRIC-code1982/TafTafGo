import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aLocalDate } from '../../../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { toDayContent, toPlanErrorMessage } from '@/features/week/screens/DayScreen/helper';
import { FR } from '@/locales';
import { DayStatus, DomainErrorCode, WeekErrorCode } from '@taftafgo/domain/types';
import type { TripOverview } from '@taftafgo/domain/types';

const DATE = aLocalDate('2026-12-18');
const ME = aParticipant('member-me', 'Nora', true);

const toContent = (trips: TripOverview[], currentTime = BEFORE_DEPARTURE, today = '2026-12-18') =>
  toDayContent(
    DATE,
    { trips, dayPlans: [{ date: DATE, status: DayStatus.PASSENGER, isException: true }] },
    aLocalDate(today),
    currentTime,
  );

describe('toDayContent', () => {
  it('shows my choice and the cars of that day only', () => {
    const otherDay = aTripOverview({ date: aLocalDate('2026-12-17') });

    const content = toContent([aTripOverview(), otherDay]);

    expect(content.selectedStatus).toBe(DayStatus.PASSENGER);
    expect(content.lockedNote).toBeNull();
    expect(content.canPropose).toBe(true);
    expect(content.sections.flatMap((section) => section.trips)).toHaveLength(1);
  });

  it('has no choice when the day is not planned', () => {
    const content = toDayContent(DATE, { trips: [], dayPlans: [] }, DATE, BEFORE_DEPARTURE);

    expect(content.selectedStatus).toBeNull();
    expect(content.sections).toEqual([]);
  });

  it.each([
    ['I drive', aTripOverview({ driver: ME }), BEFORE_DEPARTURE, FR.day.drivingNote],
    ['I ride', aTripOverview({ isMeAboard: true }), BEFORE_DEPARTURE, FR.day.ridingNote],
    ['my trip has left', aTripOverview({ driver: ME }), AFTER_DEPARTURE, FR.day.leftNote],
  ])('locks the choice when %s', (_case, trip, currentTime, note) => {
    const content = toContent([trip], currentTime);

    expect(content.lockedNote).toBe(note);
    expect(content.canPropose).toBe(false);
  });

  it('locks a past day', () => {
    const content = toContent([], AFTER_DEPARTURE, '2026-12-21');

    expect(content.lockedNote).toBe(FR.day.pastNote);
    expect(content.canPropose).toBe(false);
  });
});

describe('toPlanErrorMessage', () => {
  it.each([
    [WeekErrorCode.DAY_PAST, FR.day.pastNote],
    [WeekErrorCode.ALREADY_DRIVING, FR.day.alreadyDriving],
    [WeekErrorCode.ALREADY_RIDING, FR.day.alreadyRiding],
    [DomainErrorCode.OFFLINE, FR.day.offline],
    [DomainErrorCode.UNEXPECTED, FR.day.unexpected],
  ])('explains %s', (code, message) => {
    expect(toPlanErrorMessage({ code })).toBe(message);
  });
});
