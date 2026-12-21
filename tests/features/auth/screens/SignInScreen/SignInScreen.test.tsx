import { render, screen } from '@testing-library/react-native';

import { createAuthStateWrapper } from '../../../../utils/fakeServices';
import { SignInScreen } from '@/features/auth/screens/SignInScreen';

describe('SignInScreen', () => {
  it('shows the sign-in form', async () => {
    const { wrapper } = createAuthStateWrapper();

    await render(<SignInScreen />, { wrapper });

    expect(screen.getByTestId('sign_in.screen')).toBeTruthy();
    expect(screen.getByTestId('sign_in.email_input')).toBeTruthy();
  });
});
