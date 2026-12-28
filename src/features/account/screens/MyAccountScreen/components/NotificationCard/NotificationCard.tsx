import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import { NotificationAction, type NotificationItem } from '../../types';

interface NotificationCardProps {
  item: NotificationItem;
  /** Scope of the screen: the button is `<scope>.notifications_button`. */
  scope: string;
  isEnabling: boolean;
  onEnable: () => void;
  onOpenSettings: () => void;
}

/** The « Notifications » line of « Mon compte »: whether this phone gets them, and what to do. */
export const NotificationCard = (props: NotificationCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const action = props.item.action;

  const handlePress = () => {
    if (action?.kind === NotificationAction.OPEN_SETTINGS) {
      props.onOpenSettings();

      return;
    }
    props.onEnable();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{FR.notifications.statusTitle}</Text>
      <Text style={styles.status} testID={`${props.scope}.notifications_status`}>
        {props.item.text}
      </Text>
      {action !== null && (
        <View style={styles.actionContainer}>
          <Button
            accessibilityLabel={action.accessibilityLabel}
            isLoading={props.isEnabling}
            label={action.label}
            onPress={handlePress}
            testID={`${props.scope}.notifications_button`}
            variant={ButtonVariant.OUTLINE}
          />
        </View>
      )}
    </View>
  );
};
