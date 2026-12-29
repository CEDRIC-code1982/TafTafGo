import { aLocalDate } from '../../../../utils/fakeServices';
import {
  aMonth,
  aPastMonth,
  aTransfer,
  KARIM,
  LEA,
  ME,
} from '../../../../utils/settlementFixtures';
import { aMoney } from '../../../../utils/tripFixtures';
import { toPastMonthsContent } from '@/features/settlement/screens/PastMonthsScreen/helper';
import { PastMonthTone } from '@/features/settlement/screens/PastMonthsScreen/types';
import { formatMoney, FR } from '@/locales';
import { BalanceDirection, TransferStatus, type PastMonth } from '@taftafgo/domain/types';

const TODAY = aLocalDate('2026-12-18');
const CONFIRMED = TransferStatus.CONFIRMED;

const toItem = (overrides: Partial<PastMonth> = {}, today = TODAY) =>
  toPastMonthsContent([aPastMonth(overrides)], today).years[0]?.months[0];

describe('toPastMonthsContent', () => {
  it('has one block per year, in the order of the server', () => {
    const content = toPastMonthsContent(
      [
        aPastMonth({ month: aMonth('2027-01-01') }),
        aPastMonth({ month: aMonth('2026-12-01') }),
        aPastMonth({ month: aMonth('2026-11-01') }),
      ],
      aLocalDate('2027-02-03'),
    );

    expect(content.years.map((y) => [y.year, y.months.map((m) => m.id)])).toEqual([
      ['2027', ['2027-01']],
      ['2026', ['2026-12', '2026-11']],
    ]);
    expect(toPastMonthsContent([], TODAY)).toEqual({ years: [] });
  });

  describe('the status of a month', () => {
    const mine = aTransfer('mine');
    const others = aTransfer('others', { debtor: KARIM, creditor: LEA });

    it('is to settle until every transfer of the user is confirmed', () => {
      const declared = { ...mine, status: TransferStatus.DECLARED };
      const received = aTransfer('received', { debtor: KARIM, creditor: ME, status: CONFIRMED });

      expect(toItem({ transfers: [mine] })?.tone).toBe(PastMonthTone.DUE);
      expect(toItem({ transfers: [received, declared] })).toMatchObject({
        tone: PastMonthTone.DUE,
        isToSettle: true,
        status: FR.pastMonths.withTrips(FR.pastMonths.toSettle, FR.balances.tripCount(3)),
      });
    });

    it('is settled for the user while others still owe each other, and the progress says so', () => {
      const item = toItem({ transfers: [{ ...mine, status: CONFIRMED }, others] });

      expect(item).toMatchObject({
        tone: PastMonthTone.SETTLED,
        isToSettle: false,
        status: FR.pastMonths.withTrips(FR.pastMonths.settled, FR.balances.tripCount(3)),
        progress: FR.balances.settledCount(1, 2),
      });
    });

    it('has nothing to settle when the transfers are between others', () => {
      expect(toItem({ transfers: [others] })).toMatchObject({
        tone: PastMonthTone.NONE,
        isToSettle: false,
        progress: FR.balances.settledCount(0, 1),
      });
    });

    it('has no progress when nobody owed anything', () => {
      expect(toItem()).toMatchObject({
        tone: PastMonthTone.NONE,
        progress: null,
        transfers: [],
      });
    });
  });

  it('shows the transfers without anything to answer', () => {
    const item = toItem({ transfers: [aTransfer('transfer-1')] });

    expect(item?.transfers).toHaveLength(1);
    expect(item?.transfers[0]).toMatchObject({ id: 'transfer-1', hint: null, actions: [] });
  });

  it('has no trips to open for a month without any', () => {
    expect(
      toItem({
        balance: { direction: BalanceDirection.EVEN, amountCents: aMoney(0) },
        tripCount: 0,
      }),
    ).toMatchObject({
      status: FR.pastMonths.nothingToSettle,
      tripsLabel: null,
      accessibilityLabel: `Novembre, ${FR.pastMonths.nothingToSettle}`,
    });
  });

  it('says the balance in words, which way it went', () => {
    const amountCents = aMoney(801);
    const owed = { direction: BalanceDirection.IS_OWED, amountCents };

    expect(toItem()?.accessibilityLabel).toContain(FR.pastMonths.youOwed(formatMoney(amountCents)));
    expect(toItem({ balance: owed })?.accessibilityLabel).toContain(
      FR.pastMonths.youWereOwed(formatMoney(amountCents)),
    );
  });

  it('names the year out loud and on the button, not on the line under its year', () => {
    const item = toItem({}, aLocalDate('2027-01-04'));

    expect(item?.title).toBe('Novembre');
    expect(item?.accessibilityLabel).toMatch(/^Novembre 2026, /);
    expect(item?.tripsLabel).toBe(FR.balances.seeTrips('de novembre 2026'));
    expect(toItem()?.tripsLabel).toBe(FR.balances.seeTrips('de novembre'));
  });
});
