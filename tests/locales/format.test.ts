import { aLocalDate } from '../utils/fakeServices';
import { formatDayLabel, formatTime } from '@/locales';

describe('formatDayLabel', () => {
  it('gives the weekday, day and month, capitalised', () => {
    expect(formatDayLabel(aLocalDate('2026-12-18'))).toBe('Vendredi 18 décembre');
  });

  it('keeps the day whatever the time zone of the device', () => {
    expect(formatDayLabel(aLocalDate('2027-01-01'))).toBe('Vendredi 1 janvier');
  });
});

describe('formatTime', () => {
  it('gives hours and minutes on two digits', () => {
    expect(formatTime(new Date(2026, 11, 18, 8, 2))).toBe('08:02');
  });
});
