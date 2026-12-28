import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { NotificationCard } from '@/features/account/screens/MyAccountScreen/components/NotificationCard';
import { NotificationAction } from '@/features/account/screens/MyAccountScreen/types';
import { FR } from '@/locales';

type NotificationCardProps = ComponentProps<typeof NotificationCard>;

const BUTTON = 'my_account.notifications_button';

const renderCard = async (overrides: Partial<NotificationCardProps> = {}) => {
  const props: NotificationCardProps = {
    item: {
      text: FR.notifications.statusOff,
      action: {
        kind: NotificationAction.ENABLE,
        label: FR.notifications.enable,
        accessibilityLabel: FR.notifications.enableLabel,
      },
    },
    scope: 'my_account',
    isEnabling: false,
    onEnable: jest.fn(),
    onOpenSettings: jest.fn(),
    ...overrides,
  };
  await render(<NotificationCard {...props} />);

  return props;
};

describe('NotificationCard', () => {
  it('only shows the status when there is nothing to do', async () => {
    await renderCard({ item: { text: FR.notifications.statusUnsupported, action: null } });

    expect(screen.getByTestId('my_account.notifications_status')).toHaveTextContent(
      FR.notifications.statusUnsupported,
    );
    expect(screen.queryByTestId(BUTTON)).toBeNull();
  });

  it('turns the notifications on', async () => {
    const props = await renderCard();

    await fireEvent.press(screen.getByLabelText(FR.notifications.enableLabel));

    expect(props.onEnable).toHaveBeenCalledTimes(1);
    expect(props.onOpenSettings).not.toHaveBeenCalled();
  });

  it('opens the settings of the phone', async () => {
    const props = await renderCard({
      item: {
        text: FR.notifications.statusBlocked,
        action: {
          kind: NotificationAction.OPEN_SETTINGS,
          label: FR.notifications.openSettings,
          accessibilityLabel: FR.notifications.openSettingsLabel,
        },
      },
    });

    await fireEvent.press(screen.getByTestId(BUTTON));

    expect(props.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(props.onEnable).not.toHaveBeenCalled();
  });

  it('waits for the answer of the phone', async () => {
    const props = await renderCard({ isEnabling: true });

    await fireEvent.press(screen.getByTestId(BUTTON));

    expect(props.onEnable).not.toHaveBeenCalled();
  });
});
