import { focusManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

const handleAppStateChange = (status: AppStateStatus) => {
  focusManager.setFocused(status === 'active');
};

/**
 * Tells TanStack Query when the app comes back to the foreground: queries on screen reload, so
 * that someone who opens the app again sees who boarded in the meantime.
 */
export const useRefetchOnAppFocus = () => {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, []);
};
