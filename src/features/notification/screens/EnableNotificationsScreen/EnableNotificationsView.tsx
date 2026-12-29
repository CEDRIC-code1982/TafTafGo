import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { EnableNotificationsViewModel } from './types';
import { ActionErrorBanner } from '../../../../components/ActionErrorBanner';
import { Button, ButtonVariant } from '../../../../components/Button';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';

const SCOPE = 'enable_notifications';

interface EnableNotificationsViewProps extends EnableNotificationsViewModel {
  /** « Plus tard », or the cross. */
  onClose: () => void;
}

/**
 * Pure view of « Activer les notifications ? »: what the app would write about, before the
 * dialog of the phone, which can only be shown a couple of times and explains nothing.
 */
export const EnableNotificationsView = (props: EnableNotificationsViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={FR.notifications.inviteTitle} />
        <Text style={styles.text} testID={`${SCOPE}.text`}>
          {props.text}
        </Text>
        {props.error !== null && (
          <ActionErrorBanner message={props.error} testID={`${SCOPE}.error_banner`} />
        )}
        <View style={styles.actionsContainer}>
          <Button
            isLoading={props.isEnabling}
            label={FR.notifications.enable}
            onPress={props.onEnable}
            testID={`${SCOPE}.enable_button`}
          />
          <Button
            isDisabled={props.isEnabling}
            label={FR.notifications.later}
            onPress={props.onClose}
            testID={`${SCOPE}.later_button`}
            variant={ButtonVariant.TEXT}
          />
        </View>
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
