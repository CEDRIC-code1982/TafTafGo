import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { MyAccountView } from '@/features/account/screens/MyAccountScreen/MyAccountView';

type MyAccountViewProps = ComponentProps<typeof MyAccountView>;

const renderView = async (overrides: Partial<MyAccountViewProps> = {}) => {
  const props: MyAccountViewProps = {
    email: 'lea@example.com',
    isSigningOut: false,
    notificationItem: null,
    isEnablingNotifications: false,
    error: null,
    onSignOut: jest.fn(),
    onOpenPrivacyPolicy: jest.fn(),
    onOpenTerms: jest.fn(),
    onReport: jest.fn(),
    onEnableNotifications: jest.fn(),
    onOpenPhoneSettings: jest.fn(),
    onClose: jest.fn(),
    onOpenDeleteAccount: jest.fn(),
    ...overrides,
  };
  await render(<MyAccountView {...props} />);

  return props;
};

describe('MyAccountView', () => {
  it('shows the address of the account', async () => {
    await renderView();

    expect(screen.getByTestId('my_account.email')).toHaveTextContent('lea@example.com');
    expect(screen.queryByTestId('my_account.error_banner')).toBeNull();
  });

  it('says whether the phone receives the notifications, once it is known', async () => {
    await renderView();
    expect(screen.queryByTestId('my_account.notifications_status')).toBeNull();
    await screen.unmount();

    await renderView({ notificationItem: { text: 'Activées sur ce téléphone.', action: null } });
    expect(screen.getByTestId('my_account.notifications_status')).toHaveTextContent(
      'Activées sur ce téléphone.',
    );
  });

  it('signs out', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.sign_out_button'));

    expect(props.onSignOut).toHaveBeenCalledTimes(1);
  });

  it('opens the privacy policy', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.privacy_button'));

    expect(props.onOpenPrivacyPolicy).toHaveBeenCalledTimes(1);
  });

  it('opens the terms of use', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.terms_button'));

    expect(props.onOpenTerms).toHaveBeenCalledTimes(1);
  });

  it('reports a problem', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.report_button'));

    expect(props.onReport).toHaveBeenCalledTimes(1);
  });

  it('opens the deletion', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.delete_button'));

    expect(props.onOpenDeleteAccount).toHaveBeenCalledTimes(1);
  });

  it('closes', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('my_account.close_button'));

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('waits for the sign-out before anything else', async () => {
    const props = await renderView({ isSigningOut: true });

    await fireEvent.press(screen.getByTestId('my_account.delete_button'));

    expect(screen.getByTestId('my_account.sign_out_button.spinner')).toBeTruthy();
    expect(props.onOpenDeleteAccount).not.toHaveBeenCalled();
  });

  it('shows why the sign-out failed', async () => {
    await renderView({ error: 'Pas de réseau' });

    expect(screen.getByTestId('my_account.error_banner')).toHaveTextContent('Pas de réseau');
  });
});
