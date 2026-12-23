/** Before the departure of the trip of `aTripOverview`, on Friday 18 December 2026 at 08:05. */
export const BEFORE_DEPARTURE = Date.parse('2026-12-18T06:00:00Z');

/** That same evening, once that trip has left and come back. */
export const AFTER_DEPARTURE = Date.parse('2026-12-18T18:00:00Z');

/** The real clock, read before any spy replaces it: a test may then set the time twice. */
const readRealTime = Date.now.bind(Date);

/**
 * Sets the clock of the device for a test. It goes on from there, as a real one does, so that two
 * actions in a row keep their order. To undo with `jest.restoreAllMocks()`.
 */
export const setDeviceTime = (time: number): void => {
  const offset = time - readRealTime();
  jest.spyOn(Date, 'now').mockImplementation(() => readRealTime() + offset);
};
