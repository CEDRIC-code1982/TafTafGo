/**
 * Worklets run on a native thread that does not exist under Jest: here everything runs on the JS
 * thread, so that calling back to it is a plain call. Jest applies this file to every test, as
 * the package comes from node_modules.
 */
import type { scheduleOnRN as realScheduleOnRN } from 'react-native-worklets';

export const scheduleOnRN: typeof realScheduleOnRN = (callback, ...args) => {
  callback(...args);
};
