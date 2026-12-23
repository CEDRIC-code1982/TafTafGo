import { AccountSetupView } from './AccountSetupView';
import { useAccountSetupViewModel } from './hooks/useAccountSetupViewModel';

/** Container of the screen shown while the account loads: wires its ViewModel to its View. */
export const AccountSetupScreen = () => {
  const viewModel = useAccountSetupViewModel();

  return <AccountSetupView {...viewModel} />;
};
