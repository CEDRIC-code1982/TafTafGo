import { toPickerDate, toTimeValue } from '@/components/TimeField/helper';

describe('toPickerDate', () => {
  it('opens on the local time shown by the field', () => {
    const date = toPickerDate('17:35');

    expect(date.getHours()).toBe(17);
    expect(date.getMinutes()).toBe(35);
    expect(date.getSeconds()).toBe(0);
  });

  it.each(['', '7h30', '24:00', '12:60', '8:00'])(
    'opens on 08:00 when « %s » is no time',
    (value) => {
      expect(toTimeValue(toPickerDate(value))).toBe('08:00');
    },
  );
});

describe('toTimeValue', () => {
  it('writes the hour and the minute on two digits', () => {
    expect(toTimeValue(new Date(2026, 6, 1, 7, 5, 59))).toBe('07:05');
  });

  it.each(['00:00', '08:03', '12:00', '23:59'])('gives « %s » back unchanged', (value) => {
    expect(toTimeValue(toPickerDate(value))).toBe(value);
  });
});
