import { aMonth } from '../../../utils/settlementFixtures';
import { aMonthlyStatement, aStatementLine } from '../../../utils/statementFixtures';
import { aMoney } from '../../../utils/tripFixtures';
import { buildStatementHtml } from '@/services/data/statement/statementHtml';

const PAGE_CSS = '@page { margin: 48pt; }';

const NOTICE =
  'Relevé de trajets déclarés, établi avec TafTafGo à partir des trajets validés par les conducteurs. Il ne vaut pas preuve au sens du registre de preuve de covoiturage. Les montants sont des partages de frais entre collègues, sans bénéfice pour le conducteur.';

const EARLIER_MONTH_NOTE =
  '<p>Un trajet validé après la clôture de son mois figure dans le relevé d’un mois suivant.</p>';

/** The lines of the document from its body on, where all it says is. */
const readBody = (html: string): string[] => html.slice(html.indexOf('<body>')).split('\n');

/** The declarations of the first rule of the style sheet with exactly this selector. */
const readRule = (html: string, selector: string): string | undefined =>
  html
    .split('\n')
    .find((line) => line.startsWith(`${selector} {`))
    ?.slice(selector.length);

describe('buildStatementHtml', () => {
  it('says exactly what the employee signs', () => {
    expect(readBody(buildStatementHtml(aMonthlyStatement(), PAGE_CSS))).toEqual([
      '<body>',
      '<h1>Relevé de covoiturage domicile-travail</h1>',
      '<p class="month">Novembre 2026</p>',
      '<p>Salarié : Léa Martin</p>',
      '<p>Employeur : Atelier Durand</p>',
      '<p>Jours covoiturés : 3</p>',
      '<table>',
      '<thead><tr><th scope="col">Date (aller-retour)</th><th scope="col">Rôle</th><th scope="col">Montant</th></tr></thead>',
      '<tbody>',
      '<tr><td>03/11/2026</td><td>Passager</td><td>3,50\u00a0€ à ma charge</td></tr>',
      '<tr><td>04/11/2026</td><td>Conducteur</td><td>5,34\u00a0€ à la charge de mes passagers</td></tr>',
      '<tr><td>05/11/2026</td><td>Passager</td><td>2,67\u00a0€ à ma charge</td></tr>',
      '</tbody>',
      '</table>',
      '<p>Passager : 2 trajets, 6,17\u00a0€ à ma charge</p>',
      '<p>Conducteur : 1 trajet, 5,34\u00a0€ à la charge de mes passagers</p>',
      '<section class="sworn">',
      '<h2>Attestation sur l’honneur</h2>',
      '<p>Je soussigné(e) Léa Martin atteste sur l’honneur avoir effectué en covoiturage les trajets domicile-travail listés ci-dessus.</p>',
      '<div class="signing">',
      '<p>Fait le 02/12/2026</p>',
      '<p>Signature</p>',
      '</div>',
      '</section>',
      `<p class="notice">${NOTICE}</p>`,
      '</body>',
      '</html>',
    ]);
  });

  it('is a French document with a title, that runs no script and downloads nothing', () => {
    const html = buildStatementHtml(aMonthlyStatement(), PAGE_CSS);

    expect(html.split('\n').slice(0, 5)).toEqual([
      '<!DOCTYPE html>',
      '<html lang="fr">',
      '<head>',
      '<meta charset="utf-8">',
      '<title>Relevé de covoiturage domicile-travail - Novembre 2026</title>',
    ]);
    expect(html).not.toMatch(/<script|<link|<img|@import|url\(|https?:/i);
  });

  it('holds the page rules of the printer, and none of its own', () => {
    expect(buildStatementHtml(aMonthlyStatement(), PAGE_CSS)).toContain(`<style>${PAGE_CSS}\n`);
    expect(buildStatementHtml(aMonthlyStatement(), '')).not.toContain('@page');
  });

  it('is black on white, wraps long names and leaves room to sign', () => {
    const html = buildStatementHtml(aMonthlyStatement(), '');

    expect(readRule(html, 'body')).toContain('background: #fff; color: #000;');
    expect(readRule(html, 'body')).toContain('overflow-wrap: anywhere;');
    expect(readRule(html, '.signing p')).toContain('height: 90pt;');
  });

  it('asks to repeat the header of the table, and to cut neither a row nor the signature', () => {
    const html = buildStatementHtml(aMonthlyStatement(), '');

    expect(readRule(html, 'thead')).toBe(' { display: table-header-group; }');
    for (const selector of ['tr', '.sworn']) {
      expect(readRule(html, selector)).toContain('break-inside: avoid; page-break-inside: avoid;');
    }
  });

  it('writes the names as they were typed, never as HTML', () => {
    const html = buildStatementHtml(
      aMonthlyStatement({
        employeeName: "<b>Léa</b> O'Neil",
        employerName: 'Durand & <script>alert("1")</script>',
      }),
      '',
    );
    const body = readBody(html);

    expect(body[3]).toBe('<p>Salarié : &lt;b&gt;Léa&lt;/b&gt; O&#39;Neil</p>');
    expect(body[4]).toBe(
      '<p>Employeur : Durand &amp; &lt;script&gt;alert(&quot;1&quot;)&lt;/script&gt;</p>',
    );
    expect(html).toContain('<p>Je soussigné(e) &lt;b&gt;Léa&lt;/b&gt; O&#39;Neil atteste');
    expect(html).not.toMatch(/<b>|<script/);
  });

  it('has no total for a role without any trip', () => {
    const passengerOnly = buildStatementHtml(
      aMonthlyStatement({
        carpoolDayCount: 1,
        lines: [aStatementLine()],
        passengerTripCount: 1,
        passengerCents: aMoney(350),
        driverTripCount: 0,
        driverCents: aMoney(0),
      }),
      '',
    );
    const driverOnly = buildStatementHtml(
      aMonthlyStatement({
        carpoolDayCount: 1,
        lines: [aStatementLine({ isDriver: true, amountCents: aMoney(534) })],
        passengerTripCount: 0,
        passengerCents: aMoney(0),
      }),
      '',
    );

    expect(passengerOnly).toContain('<p>Passager : 1 trajet, 3,50\u00a0€ à ma charge</p>');
    expect(passengerOnly).not.toContain('Conducteur : ');
    expect(driverOnly).toContain('<p>Conducteur : 1 trajet, 5,34\u00a0€');
    expect(driverOnly).not.toContain('Passager : ');
  });

  it('explains a trip of an earlier month, once, and only when there is one', () => {
    const late = aStatementLine({ concernedMonth: aMonth('2026-10-01') });
    const withLateTrips = buildStatementHtml(aMonthlyStatement({ lines: [late, late] }), '');

    expect(readBody(withLateTrips).filter((line) => line === EARLIER_MONTH_NOTE)).toHaveLength(1);
    expect(buildStatementHtml(aMonthlyStatement(), '')).not.toContain(EARLIER_MONTH_NOTE);
  });
});
