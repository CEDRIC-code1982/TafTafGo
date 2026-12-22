import { formatDayLabel } from '../../../../../locales';
import { mapScreenState, toScreenState, useSignOut, useToday } from '../../../../../state';
import type { HomeViewModel } from '../types';

/**
 * Logic of the home screen: reads today through the state layer and turns it into what HomeView
 * displays. Until the screens of the day land, the date is the only data this screen loads, and
 * signing out its only action.
 */
export const useHomeViewModel = (): HomeViewModel => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const query = useToday(timeZone);
  const signOut = useSignOut();
  const state = mapScreenState(
    toScreenState(query, () => false),
    (today) => ({ dayLabel: formatDayLabel(today) }),
  );

  return {
    state,
    isSigningOut: signOut.isPending,
    onSignOut: () => signOut.mutate(),
  };
};
