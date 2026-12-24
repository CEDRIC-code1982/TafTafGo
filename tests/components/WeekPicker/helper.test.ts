import { aLocalDate } from '../../utils/fakeServices';
import { keepComingWeeks, toWeekOptions } from '@/components/WeekPicker';
import { toWorkWeeks, WorkWeekId } from '@taftafgo/domain/types';

const toIds = (weeks: { id: WorkWeekId }[]) => weeks.map((week) => week.id);

describe('keepComingWeeks', () => {
  it('keeps both weeks until Friday included', () => {
    for (const date of ['2026-12-14', '2026-12-18']) {
      const today = aLocalDate(date);

      expect(toIds(keepComingWeeks(toWorkWeeks(today), today))).toEqual([
        WorkWeekId.CURRENT,
        WorkWeekId.NEXT,
      ]);
    }
  });

  it('keeps only the next one on a weekend', () => {
    for (const date of ['2026-12-19', '2026-12-20']) {
      const today = aLocalDate(date);

      expect(toIds(keepComingWeeks(toWorkWeeks(today), today))).toEqual([WorkWeekId.NEXT]);
    }
  });
});

describe('toWeekOptions', () => {
  const weeks = toWorkWeeks(aLocalDate('2026-12-16'));

  it('names each week and marks the selected one', () => {
    expect(toWeekOptions(weeks, WorkWeekId.NEXT)).toEqual([
      { id: WorkWeekId.CURRENT, label: 'Cette semaine', isSelected: false },
      { id: WorkWeekId.NEXT, label: 'Semaine prochaine', isSelected: true },
    ]);
  });

  it('marks none when nothing is selected', () => {
    expect(toWeekOptions(weeks).some((week) => week.isSelected)).toBe(false);
  });
});
