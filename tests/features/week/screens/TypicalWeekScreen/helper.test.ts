import {
  toggleDayStatus,
  toSaveErrorMessage,
  toTypicalDayItems,
} from '@/features/week/screens/TypicalWeekScreen/helper';
import { FR } from '@/locales';
import type { TypicalWeek } from '@taftafgo/domain/types';
import { DayStatus, DomainErrorCode } from '@taftafgo/domain/types';

const WEEK: TypicalWeek = [DayStatus.DRIVER, null, DayStatus.REMOTE, null, DayStatus.PASSENGER];

describe('toTypicalDayItems', () => {
  it('lists the five days with their choice', () => {
    expect(toTypicalDayItems(WEEK)).toEqual([
      { weekday: 1, label: FR.typicalWeek.days[0], selectedStatus: DayStatus.DRIVER },
      { weekday: 2, label: FR.typicalWeek.days[1], selectedStatus: null },
      { weekday: 3, label: FR.typicalWeek.days[2], selectedStatus: DayStatus.REMOTE },
      { weekday: 4, label: FR.typicalWeek.days[3], selectedStatus: null },
      { weekday: 5, label: FR.typicalWeek.days[4], selectedStatus: DayStatus.PASSENGER },
    ]);
  });
});

describe('toggleDayStatus', () => {
  it('sets the choice of one day and keeps the others', () => {
    expect(toggleDayStatus(WEEK, 2, DayStatus.PASSENGER)).toEqual([
      DayStatus.DRIVER,
      DayStatus.PASSENGER,
      DayStatus.REMOTE,
      null,
      DayStatus.PASSENGER,
    ]);
  });

  it('replaces the choice of a day', () => {
    expect(toggleDayStatus(WEEK, 1, DayStatus.REMOTE)[0]).toBe(DayStatus.REMOTE);
  });

  it('clears the day when the same choice is pressed again', () => {
    expect(toggleDayStatus(WEEK, 1, DayStatus.DRIVER)[0]).toBeNull();
  });
});

describe('toSaveErrorMessage', () => {
  it('tells apart a missing network from any other failure', () => {
    const offline = toSaveErrorMessage({ code: DomainErrorCode.OFFLINE });
    const unexpected = toSaveErrorMessage({ code: DomainErrorCode.UNEXPECTED });

    expect(offline).not.toBe(unexpected);
    expect(toSaveErrorMessage({ code: DomainErrorCode.FORBIDDEN })).toBe(unexpected);
  });
});
