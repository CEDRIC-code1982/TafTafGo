import { createClockService } from '@/services/infra/clock';
import { DomainErrorCode } from '@taftafgo/domain/types';

const PARIS = 'Europe/Paris';

const createClockAt = (isoInstant: string) =>
  createClockService({ getNow: () => new Date(isoInstant) });

describe('clockService', () => {
  describe('today', () => {
    it('gives the day of the time zone, not the UTC day', () => {
      // 23:30 in Paris (UTC+1 in winter) is still 22:30 UTC.
      expect(createClockAt('2026-12-18T22:30:00Z').today(PARIS)._unsafeUnwrap()).toBe('2026-12-18');
      expect(createClockAt('2026-12-18T23:30:00Z').today(PARIS)._unsafeUnwrap()).toBe('2026-12-19');
    });

    it('follows summer time', () => {
      // UTC+2 in summer: 22:30 UTC is already 00:30 the next day in Paris.
      expect(createClockAt('2026-07-14T21:59:00Z').today(PARIS)._unsafeUnwrap()).toBe('2026-07-14');
      expect(createClockAt('2026-07-14T22:30:00Z').today(PARIS)._unsafeUnwrap()).toBe('2026-07-15');
    });

    it('can be a day behind UTC', () => {
      const clock = createClockAt('2027-01-01T03:00:00Z');

      expect(clock.today('America/New_York')._unsafeUnwrap()).toBe('2026-12-31');
    });

    it('refuses an unknown time zone instead of throwing', () => {
      const clock = createClockAt('2026-12-18T12:00:00Z');

      expect(clock.today('Mars/Olympus_Mons')._unsafeUnwrapErr()).toEqual({
        code: DomainErrorCode.UNEXPECTED,
      });
    });

    it('reads the current instant when none is given', () => {
      const result = createClockService().today(PARIS);

      expect(result._unsafeUnwrap()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
