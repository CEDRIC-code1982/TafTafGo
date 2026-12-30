import { formatMoney, formatMonthAndYear, formatNumericDate, FR } from '../../../locales';
import type { MonthlyStatement, StatementLine } from '@taftafgo/domain/types';

const TEXTS = FR.statementDocument;

const HTML_ENTITIES: ReadonlyMap<string, string> = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
]);

/**
 * Black on white whatever the theme of the phone, with its own fonts: nothing is downloaded.
 * A row or the signature never spans two pages. The header of the table comes back on each page
 * on Android only: WebKit, which prints on iOS, shows it once (https://bugs.webkit.org/17205).
 */
const STYLES = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #fff; color: #000; font: 11pt/1.4 sans-serif; overflow-wrap: anywhere; }
h1 { margin: 0; font-size: 18pt; line-height: 1.2; }
h2 { margin: 0 0 6pt; font-size: 13pt; }
p { margin: 0 0 4pt; }
.month { margin-bottom: 14pt; font-size: 13pt; }
table { width: 100%; margin: 14pt 0; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }
th, td { padding: 4pt 6pt; border: 0.5pt solid #000; text-align: left; vertical-align: top; }
.sworn { margin-top: 18pt; break-inside: avoid; page-break-inside: avoid; }
.signing { display: table; width: 100%; margin-top: 10pt; }
.signing p { display: table-cell; width: 50%; height: 90pt; vertical-align: top; }
.notice { margin-top: 18pt; font-size: 9pt; break-inside: avoid; page-break-inside: avoid; }
`;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => HTML_ENTITIES.get(character) ?? character);

/** Every text of the document goes through here, the names typed by the user among them. */
const toElement = (tag: string, text: string, attributes = ''): string =>
  `<${tag}${attributes}>${escapeHtml(text)}</${tag}>`;

const toRow = (line: StatementLine): string => {
  const amount = formatMoney(line.amountCents);
  const role = line.isDriver ? TEXTS.driver : TEXTS.passenger;
  const share = line.isDriver ? TEXTS.driverAmount(amount) : TEXTS.passengerAmount(amount);
  const cells = [formatNumericDate(line.date), role, share].map((text) => toElement('td', text));

  return `<tr>${cells.join('')}</tr>`;
};

const toTable = (lines: readonly StatementLine[]): string => {
  const headers = [TEXTS.dateHeader, TEXTS.roleHeader, TEXTS.amountHeader].map((text) =>
    toElement('th', text, ' scope="col"'),
  );

  return [
    '<table>',
    `<thead><tr>${headers.join('')}</tr></thead>`,
    '<tbody>',
    ...lines.map(toRow),
    '</tbody>',
    '</table>',
  ].join('\n');
};

/** One line per role the employee had in the month, then the note about late trips, if any. */
const toSummary = (statement: MonthlyStatement): string[] => {
  const { driverCents, driverTripCount, lines, passengerCents, passengerTripCount } = statement;
  const summary: string[] = [];
  if (passengerTripCount > 0) {
    summary.push(TEXTS.passengerTotal(passengerTripCount, formatMoney(passengerCents)));
  }
  if (driverTripCount > 0) {
    summary.push(TEXTS.driverTotal(driverTripCount, formatMoney(driverCents)));
  }
  if (lines.some((line) => line.concernedMonth !== null)) {
    summary.push(TEXTS.earlierMonthNote);
  }

  return summary.map((text) => toElement('p', text));
};

/**
 * The statement as a complete HTML document, ready to print: no script, nothing to download.
 * pageCss holds the rules the printer of the phone asks for.
 */
export const buildStatementHtml = (statement: MonthlyStatement, pageCss: string): string => {
  const month = formatMonthAndYear(statement.month);

  return [
    '<!DOCTYPE html>',
    '<html lang="fr">',
    '<head>',
    '<meta charset="utf-8">',
    toElement('title', `${TEXTS.title} - ${month}`),
    `<style>${pageCss}${STYLES}</style>`,
    '</head>',
    '<body>',
    toElement('h1', TEXTS.title),
    toElement('p', month, ' class="month"'),
    toElement('p', TEXTS.employee(statement.employeeName)),
    toElement('p', TEXTS.employer(statement.employerName)),
    toElement('p', TEXTS.carpoolDays(statement.carpoolDayCount)),
    toTable(statement.lines),
    ...toSummary(statement),
    '<section class="sworn">',
    toElement('h2', TEXTS.swornTitle),
    toElement('p', TEXTS.swornText(statement.employeeName)),
    '<div class="signing">',
    toElement('p', TEXTS.signedOn(formatNumericDate(statement.createdOn))),
    toElement('p', TEXTS.signature),
    '</div>',
    '</section>',
    toElement('p', TEXTS.notice, ' class="notice"'),
    '</body>',
    '</html>',
  ].join('\n');
};
