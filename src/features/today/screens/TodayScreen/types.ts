import type { ScreenState } from '../../../../types/screenState';
import type { TripCardItem } from '../../components/TripCard';
import type { TripError } from '@taftafgo/domain/types';

/** The trips of one group. The title shows only when the day spans several groups. */
export interface TripSection {
  id: string;
  title: string | null;
  trips: TripCardItem[];
}

/** What the screen of the day shows once loaded, ready to display. */
export interface TodayContent {
  /** « 2 voitures · 3 places libres ». */
  subtitle: string;
  sections: TripSection[];
}

/** What useTodayViewModel hands to TodayView. */
export interface TodayViewModel {
  /** « Jeudi 17 décembre », null until the day is known. */
  dayLabel: string | null;
  state: ScreenState<TodayContent, TripError>;
  /** Why the last « Monter » or « Me retirer » failed, null when there is nothing to say. */
  actionError: string | null;
  /**
   * « Trajet proposé pour vendredi 18 décembre. » right after the user offered, changed or
   * cancelled their trip, else null.
   */
  confirmation: string | null;
  /** The trip whose action is under way, null when none is. */
  pendingTripId: string | null;
  /** True only while a pull-to-refresh loads the trips again. */
  isRefreshing: boolean;
  isSigningOut: boolean;
  onRefresh: () => void;
  onJoin: (tripId: string) => void;
  onLeave: (tripId: string) => void;
  onEdit: (tripId: string) => void;
  onSignOut: () => void;
}
