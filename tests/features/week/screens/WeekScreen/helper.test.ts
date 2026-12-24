import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aLocalDate } from '../../../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { ChipVariant } from '@/components/Chip';
import { toDayRows, toTypicalWeekLabel } from '@/features/week/screens/WeekScreen/helper';
import { DayActionKind } from '@/features/week/screens/WeekScreen/types';
import { FR } from '@/locales';
import { DayStatus } from '@taftafgo/domain/types';
import type { DayPlan, TripOverview } from '@taftafgo/domain/types';

const TODAY = aLocalDate('2026-12-18');
const ME = aParticipant('member-me', 'Nora', true);

const aDayPlan = (status: DayStatus | null): DayPlan => ({
  date: TODAY,
  status,
  isException: false,
});

interface RowParams {
  status?: DayStatus | null;
  trips?: TripOverview[];
  currentTime?: number;
  today?: string;
}

const toRow = (params: RowParams) => {
  const { status = null, trips = [], currentTime = BEFORE_DEPARTURE, today = TODAY } = params;
  const [row] = toDayRows(
    [TODAY],
    { trips, dayPlans: [aDayPlan(status)] },
    aLocalDate(today),
    currentTime,
  );

  return row;
};

describe('toDayRows', () => {
  it('shows a day to clarify when nothing is chosen', () => {
    expect(toRow({})).toMatchObject({
      date: TODAY,
      dayNumber: '18',
      isToday: true,
      isPast: false,
      title: FR.week.undecided,
      detail: null,
      chip: null,
      action: null,
    });
  });

  it('shows a telework day without any action', () => {
    expect(toRow({ status: DayStatus.REMOTE })).toMatchObject({
      title: 'Télétravail',
      detail: null,
      action: null,
    });
  });

  it('offers to propose the trip of a day I plan to drive', () => {
    expect(toRow({ status: DayStatus.DRIVER })).toMatchObject({
      detail: FR.week.notProposed,
      action: { kind: DayActionKind.PROPOSE, label: 'Proposer' },
    });
  });

  it('offers to choose a car when seats are left, over all the cars', () => {
    const trips = [aTripOverview({ freeSeats: 1 }), aTripOverview({ freeSeats: 2 })];

    expect(toRow({ status: DayStatus.PASSENGER, trips })).toMatchObject({
      detail: FR.today.freeSeats(3),
      action: { kind: DayActionKind.CHOOSE, label: 'Choisir' },
    });
  });

  it.each([
    ['nobody drives', [], BEFORE_DEPARTURE, FR.week.nobodyDrives],
    [
      'the only car is cancelled',
      [aTripOverview({ isCancelled: true })],
      BEFORE_DEPARTURE,
      FR.week.nobodyDrives,
    ],
    ['every car is full', [aTripOverview({ freeSeats: 0 })], BEFORE_DEPARTURE, FR.week.allFull],
    ['every car has left', [aTripOverview()], AFTER_DEPARTURE, FR.week.allLeft],
  ])('offers a passenger to drive when %s', (_case, trips, currentTime, detail) => {
    expect(toRow({ status: DayStatus.PASSENGER, trips, currentTime })).toMatchObject({
      detail,
      action: { kind: DayActionKind.PROPOSE, label: 'Je conduis' },
    });
  });

  it('shows the trip I drive rather than what I planned', () => {
    const trip = aTripOverview({
      driver: ME,
      passengers: [aParticipant('member-2', 'Tom')],
      freeSeats: 2,
    });

    const row = toRow({ status: DayStatus.REMOTE, trips: [trip] });

    expect(row).toMatchObject({
      title: FR.week.meDriving,
      chip: { label: FR.week.driver, variant: ChipVariant.DRIVER },
      action: null,
    });
    expect(row?.detail).toMatch(/^1 inscrit sur 3 places · 8,00\s€$/);
  });

  it('puts my trip in the past once it has left', () => {
    const row = toRow({ trips: [aTripOverview({ driver: ME })], currentTime: AFTER_DEPARTURE });

    expect(row?.title).toBe(FR.week.meDrove);
  });

  it('names the driver of the car I ride in', () => {
    expect(toRow({ trips: [aTripOverview({ isMeAboard: true })] })).toMatchObject({
      title: FR.week.riding('Léa'),
      detail: null,
      chip: { label: FR.week.passenger, variant: ChipVariant.PASSENGER },
      action: null,
    });
  });

  it('names a driver who deleted their account', () => {
    const trip = aTripOverview({ driver: aParticipant('member-1', null), isMeAboard: true });

    expect(toRow({ trips: [trip] })?.title).toBe(FR.week.riding(FR.today.formerMember));
  });

  it('shows no plan and no action on a past day without a trip', () => {
    expect(toRow({ status: DayStatus.DRIVER, today: '2026-12-21' })).toMatchObject({
      isPast: true,
      isToday: false,
      title: FR.week.noTrip,
      detail: null,
      action: null,
    });
  });

  it('reads the date, the title and the detail to a screen reader', () => {
    const row = toRow({ status: DayStatus.DRIVER });

    expect(row?.accessibilityLabel).toContain(`${row?.title}, ${FR.week.notProposed}`);
    expect(row?.accessibilityLabel).toContain('18 décembre');
  });
});

describe('toTypicalWeekLabel', () => {
  it('invites to create the typical week when no day is chosen', () => {
    expect(toTypicalWeekLabel([null, null, null, null, null])).toBe('Créer ma semaine type');
  });

  it.each([
    ['one day is chosen', [DayStatus.DRIVER, null, null, null, null]],
    ['it is not known yet', undefined],
  ])('offers to change it when %s', (_case, typicalWeek) => {
    expect(toTypicalWeekLabel(typicalWeek)).toBe('Modifier ma semaine type');
  });
});
