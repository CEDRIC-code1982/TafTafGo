import { fireEvent, render, screen } from '@testing-library/react-native';

import { SignInCallbackView } from '@/features/auth/screens/SignInCallbackScreen/SignInCallbackView';
import { SignInCallbackStatus } from '@/features/auth/screens/SignInCallbackScreen/types';
import { FR } from '@/locales';

const renderView = (status: SignInCallbackStatus) => {
  const onRetry = jest.fn();
  const onBackToSignIn = jest.fn();

  return render(
    <SignInCallbackView onBackToSignIn={onBackToSignIn} onRetry={onRetry} status={status} />,
  ).then(() => ({ onBackToSignIn, onRetry }));
};

describe('SignInCallbackView', () => {
  it('waits for the sign-in', async () => {
    await renderView(SignInCallbackStatus.PENDING);

    expect(screen.getByTestId('sign_in_callback.pending')).toBeTruthy();
    expect(screen.queryByTestId('sign_in_callback.failure')).toBeNull();
  });

  it('offers to retry when the network is down, the link being still good', async () => {
    const { onRetry } = await renderView(SignInCallbackStatus.OFFLINE);

    await fireEvent.press(screen.getByTestId('sign_in_callback.retry_button'));

    expect(screen.getByTestId('sign_in_callback.failure')).toHaveTextContent(
      FR.signInCallback.offlineTitle,
      { exact: false },
    );
    expect(screen.queryByTestId('sign_in_callback.back_to_sign_in_button')).toBeNull();
    expect(onRetry).toHaveBeenCalled();
  });

  it.each([
    [SignInCallbackStatus.INVALID_LINK, FR.signInCallback.invalidLinkTitle],
    [SignInCallbackStatus.UNEXPECTED, FR.signInCallback.unexpectedTitle],
  ])('sends back to the sign-in for a new link on %p', async (status, title) => {
    const { onBackToSignIn } = await renderView(status);

    await fireEvent.press(screen.getByTestId('sign_in_callback.back_to_sign_in_button'));

    expect(screen.getByTestId('sign_in_callback.failure')).toHaveTextContent(title, {
      exact: false,
    });
    expect(screen.queryByTestId('sign_in_callback.retry_button')).toBeNull();
    expect(onBackToSignIn).toHaveBeenCalled();
  });
});
