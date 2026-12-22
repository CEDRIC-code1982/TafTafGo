import type { ScreenState } from '../../../../types/screenState';
import type { DomainError } from '@taftafgo/domain/types';

/** What the home screen shows once loaded, ready to display. */
export interface HomeContent {
  dayLabel: string;
}

/** What useHomeViewModel hands to HomeView. */
export interface HomeViewModel {
  state: ScreenState<HomeContent, DomainError>;
  isSigningOut: boolean;
  onSignOut: () => void;
}
