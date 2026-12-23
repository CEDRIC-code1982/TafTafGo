import type { ScreenState } from '../../../../types/screenState';
import type { DomainError } from '@taftafgo/domain/types';

/**
 * What useAccountSetupViewModel hands to AccountSetupView: the account is loading, or could not
 * load and can be retried. The screen has no data of its own, hence null once ready.
 */
export interface AccountSetupViewModel {
  state: ScreenState<null, DomainError>;
  isSigningOut: boolean;
  onSignOut: () => void;
}
