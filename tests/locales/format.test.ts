import { aLocalDate } from '../utils/fakeServices';
import { formatDate, formatDayLabel, formatInvitationCode, formatTime } from '@/locales';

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

describe('formatDate', () => {
  it('gives the day and month', () => {
    expect(formatDate(new Date(2026, 11, 30, 9, 0))).toBe('30 décembre');
  });
});

describe('formatInvitationCode', () => {
  it('splits a code into two blocks of 4', () => {
    expect(formatInvitationCode('K7QM4XRP')).toBe('K7QM-4XRP');
  });

  it('adds the dash once the first block is typed', () => {
    expect(formatInvitationCode('K7QM')).toBe('K7QM');
    expect(formatInvitationCode('K7QM4')).toBe('K7QM-4');
  });
});
