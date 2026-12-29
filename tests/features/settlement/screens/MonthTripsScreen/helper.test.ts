import { aLocalDate } from '../../../../utils/fakeServices';
import { aMonth, aMonthTrip, aMonthTrips } from '../../../../utils/settlementFixtures';
import { aMoney } from '../../../../utils/tripFixtures';
import { toMonthTripsContent } from '@/features/settlement/screens/MonthTripsScreen/helper';
import { formatDayInSentence, formatMoney, formatShortWeekday, FR } from '@/locales';
import { BalanceDirection, type MonthTrip } from '@taftafgo/domain/types';

const PRICE = formatMoney(aMoney(800));
/** The trip of the fixtures, driven by the user: two passengers owe them 2.67 EUR each. */
const DRIVEN: Partial<MonthTrip> = {
  isDriver: true,
  driverFirstName: 'Cédric',
  passengerFirstNames: ['Karim', 'Léa'],
  balance: { direction: BalanceDirection.IS_OWED, amountCents: aMoney(534) },
};

const TODAY = aLocalDate('2026-12-18');

const toTripItem = (overrides: Partial<MonthTrip> = {}, today = TODAY) =>
  toMonthTripsContent(aMonthTrips({ trips: [aMonthTrip('trip-1', overrides)] }), today).trips[0];

describe('toMonthTripsContent', () => {
  describe('the totals', () => {
    it('separates the shares to pay from what the passengers owe', () => {
      const monthTrips = aMonthTrips({
        balance: { direction: BalanceDirection.EVEN, amountCents: aMoney(0) },
        driverCents: aMoney(534),
        driverTripCount: 1,
      });

      expect(toMonthTripsContent(monthTrips, TODAY).summary).toEqual({
        passengerLabel: FR.monthTrips.asPassenger(2),
        passengerAmount: '\u22125,34\u00a0€',
        driverLabel: FR.monthTrips.asDriver(1),
        driverAmount: '+5,34\u00a0€',
        balanceAmount: '0,00\u00a0€',
      });
    });

    it('signs the balance of a month to pay, and leaves zero without any sign', () => {
      expect(toMonthTripsContent(aMonthTrips(), TODAY).summary).toMatchObject({
        driverAmount: '0,00\u00a0€',
        balanceAmount: '\u22125,34\u00a0€',
      });
    });

    it('tells whether the user drove', () => {
      const driven = aMonthTrips({ driverTripCount: 1 });

      expect(toMonthTripsContent(aMonthTrips(), TODAY).hasDriven).toBe(false);
      expect(toMonthTripsContent(driven, TODAY).hasDriven).toBe(true);
    });
  });

  describe('the trips', () => {
    it('keeps the order of the server', () => {
      const ids = toMonthTripsContent(aMonthTrips(), TODAY).trips.map((trip) => trip.id);

      expect(ids).toEqual(['trip-2', 'trip-1']);
    });

    it('shows a trip in the car of someone else, with the share to pay', () => {
      const { date } = aMonthTrip('trip-1');
      const title = FR.monthTrips.carOf('Karim');
      const details = FR.monthTrips.shared(PRICE, 3);

      expect(toTripItem()).toEqual({
        id: 'trip-1',
        weekday: formatShortWeekday(date),
        dayNumber: '17',
        title,
        details,
        lateNote: null,
        amount: '\u22122,67\u00a0€',
        isOwedToMe: false,
        accessibilityLabel: [
          formatDayInSentence(date),
          title,
          details,
          FR.monthTrips.youOwe(formatMoney(aMoney(267))),
        ].join(', '),
      });
    });

    it('names the passengers of a trip driven by the user', () => {
      const trip = toTripItem(DRIVEN);

      expect(trip).toMatchObject({
        title: FR.today.myCar,
        details: FR.monthTrips.sharedWith(PRICE, 3, 'Karim, Léa'),
        amount: '+5,34\u00a0€',
        isOwedToMe: true,
      });
      expect(trip?.accessibilityLabel).toContain(
        FR.monthTrips.youAreOwed(formatMoney(aMoney(534))),
      );
    });

    it('has nothing to share when nobody came', () => {
      const trip = toTripItem({
        ...DRIVEN,
        passengerFirstNames: [],
        participantCount: 1,
        balance: { direction: BalanceDirection.EVEN, amountCents: aMoney(0) },
      });

      expect(trip).toMatchObject({
        details: FR.monthTrips.alone(PRICE),
        amount: '0,00\u00a0€',
        isOwedToMe: false,
      });
      expect(trip?.accessibilityLabel).toContain(FR.monthTrips.nothingDue);
    });

    it('replaces the first name of the people whose account is deleted', () => {
      expect(toTripItem({ driverFirstName: null })?.title).toBe(FR.monthTrips.formerMemberCar);
      expect(toTripItem({ ...DRIVEN, passengerFirstNames: ['Karim', null] })?.details).toBe(
        FR.monthTrips.sharedWith(PRICE, 3, `Karim, ${FR.today.formerMember}`),
      );
    });

    it('explains why a trip of an earlier month counts in this one', () => {
      const lateNote = FR.monthTrips.validatedLate('de novembre');
      const trip = toTripItem({ concernedMonth: aMonth('2026-11-01') });

      expect(trip?.lateNote).toBe(lateNote);
      expect(trip?.accessibilityLabel).toContain(lateNote);
    });

    it('names the year of an earlier month of another year', () => {
      const trip = toTripItem({ concernedMonth: aMonth('2026-11-01') }, aLocalDate('2027-01-04'));

      expect(trip?.lateNote).toBe(FR.monthTrips.validatedLate('de novembre 2026'));
    });
  });
});
