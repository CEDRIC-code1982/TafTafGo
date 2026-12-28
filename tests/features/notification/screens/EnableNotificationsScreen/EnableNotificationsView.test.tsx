import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { EnableNotificationsView } from '@/features/notification/screens/EnableNotificationsScreen/EnableNotificationsView';
import { FR } from '@/locales';

type EnableNotificationsViewProps = ComponentProps<typeof EnableNotificationsView>;

const renderView = async (overrides: Partial<EnableNotificationsViewProps> = {}) => {
  const props: EnableNotificationsViewProps = {
    text: FR.notifications.invitePassenger,
    isEnabling: false,
    error: null,
    onEnable: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  await render(<EnableNotificationsView {...props} />);

  return props;
};

describe('EnableNotificationsView', () => {
  it('says what the app would write about', async () => {
    await renderView();

    expect(screen.getByText(FR.notifications.inviteTitle)).toBeTruthy();
    expect(screen.getByTestId('enable_notifications.text')).toHaveTextContent(
      FR.notifications.invitePassenger,
    );
    expect(screen.queryByTestId('enable_notifications.error_banner')).toBeNull();
  });

  it('turns the notifications on', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('enable_notifications.enable_button'));

    expect(props.onEnable).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('closes from « Plus tard » as from the cross', async () => {
    const props = await renderView();

    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    await fireEvent.press(screen.getByTestId('enable_notifications.close_button'));

    expect(props.onClose).toHaveBeenCalledTimes(2);
    expect(props.onEnable).not.toHaveBeenCalled();
  });

  it('waits for the answer of the phone', async () => {
    const props = await renderView({ isEnabling: true });

    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));

    expect(screen.getByTestId('enable_notifications.enable_button')).toBeDisabled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('says why it failed', async () => {
    await renderView({ error: FR.notifications.enableFailed });

    expect(screen.getByTestId('enable_notifications.error_banner')).toHaveTextContent(
      FR.notifications.enableFailed,
    );
  });
});
