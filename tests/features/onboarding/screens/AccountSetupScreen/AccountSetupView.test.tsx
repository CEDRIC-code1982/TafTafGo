import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccountSetupView } from '@/features/onboarding/screens/AccountSetupScreen/AccountSetupView';
import type { AccountSetupViewModel } from '@/features/onboarding/screens/AccountSetupScreen/types';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

const createProps = (props: Partial<AccountSetupViewModel> = {}): AccountSetupViewModel => ({
  state: { status: ScreenStatus.LOADING },
  isSigningOut: false,
  onSignOut: jest.fn(),
  ...props,
});

describe('AccountSetupView', () => {
  it('shows a skeleton while the account loads, and lets the user sign out', async () => {
    const props = createProps();
    await render(<AccountSetupView {...props} />);

    await fireEvent.press(screen.getByTestId('account_setup.sign_out_button'));

    expect(screen.getByTestId('account_setup.skeleton')).toBeTruthy();
    expect(screen.queryByTestId('account_setup.error_banner')).toBeNull();
    expect(props.onSignOut).toHaveBeenCalled();
  });

  it('shows the error with a button to try again', async () => {
    const retry = jest.fn();
    const props = createProps({
      state: {
        status: ScreenStatus.ERROR,
        error: { code: DomainErrorCode.OFFLINE },
        cache: null,
        retry,
      },
    });
    await render(<AccountSetupView {...props} />);

    await fireEvent.press(screen.getByTestId('account_setup.retry_button'));

    expect(screen.getByTestId('account_setup.error_banner')).toBeTruthy();
    expect(screen.queryByTestId('account_setup.skeleton')).toBeNull();
    expect(retry).toHaveBeenCalled();
  });
});
