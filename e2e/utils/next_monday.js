/* global output */

// Hands the Monday of next week to the flow as output.nextMonday (YYYY-MM-DD): a
// working day still to come, whatever the day of the run.
const DAYS_IN_WEEK = 7;

const monday = new Date();
// getDay() counts from Sunday, 0. On a Monday, the next one is a whole week away.
const daysAhead = (DAYS_IN_WEEK + 1 - monday.getDay()) % DAYS_IN_WEEK || DAYS_IN_WEEK;
monday.setDate(monday.getDate() + daysAhead);

// Not toISOString(): it gives the day in UTC, still yesterday just after midnight.
const month = String(monday.getMonth() + 1).padStart(2, '0');
const day = String(monday.getDate()).padStart(2, '0');

output.nextMonday = `${monday.getFullYear()}-${month}-${day}`;
