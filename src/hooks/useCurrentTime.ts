import { useEffect, useState } from 'react';

const REFRESH_INTERVAL_MS = 60_000;

/**
 * The time on the device, in milliseconds, refreshed every minute: what depends on it (a code that
 * expires) changes on a screen left open, without a gesture.
 */
export const useCurrentTime = (): number => {
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), REFRESH_INTERVAL_MS);

    return () => clearInterval(interval);
  }, []);

  return currentTime;
};
