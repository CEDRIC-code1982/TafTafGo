import { aMonth } from './settlementFixtures';
import { aMoney } from './tripFixtures';
import {
  toLocalDate,
  type LocalDate,
  type MonthlyStatement,
  type StatementLine,
} from '@taftafgo/domain/types';

const aDate = (day: string): LocalDate => toLocalDate(day)._unsafeUnwrap();

/** A trip of 3 November 2026 ridden for 3.50 EUR, which a test overrides field by field. */
export const aStatementLine = (overrides: Partial<StatementLine> = {}): StatementLine => ({
  date: aDate('2026-11-03'),
  isDriver: false,
  amountCents: aMoney(350),
  concernedMonth: null,
  ...overrides,
});

/** The statement of November 2026: two trips ridden and one driven, over three days. */
export const aMonthlyStatement = (overrides: Partial<MonthlyStatement> = {}): MonthlyStatement => ({
  month: aMonth('2026-11-01'),
  employeeName: 'Léa Martin',
  employerName: 'Atelier Durand',
  createdOn: aDate('2026-12-02'),
  carpoolDayCount: 3,
  lines: [
    aStatementLine(),
    aStatementLine({ date: aDate('2026-11-04'), isDriver: true, amountCents: aMoney(534) }),
    aStatementLine({ date: aDate('2026-11-05'), amountCents: aMoney(267) }),
  ],
  passengerTripCount: 2,
  passengerCents: aMoney(617),
  driverTripCount: 1,
  driverCents: aMoney(534),
  ...overrides,
});
