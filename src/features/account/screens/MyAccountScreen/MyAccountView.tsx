import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { NotificationCard } from './components/NotificationCard';
import { getStyles } from './styles';
import type { MyAccountViewModel } from './types';
import { ActionErrorBanner } from '../../../../components/ActionErrorBanner';
import { Button, ButtonVariant } from '../../../../components/Button';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';

const SCOPE = 'my_account';

type MyAccountViewProps = MyAccountViewModel & {
  onClose: () => void;
  onOpenDeleteAccount: () => void;
};

/**
 * « Mon compte »: the address used to sign in, the notifications of this phone, signing out,
 * reporting a problem, the terms of use, the privacy policy, and the way to delete the account.
 */
export const MyAccountView = (props: MyAccountViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={FR.account.title} />
        <View style={styles.cardContainer}>
          <Text style={styles.note}>{FR.account.emailLabel}</Text>
          <Text selectable style={styles.email} testID={`${SCOPE}.email`}>
            {props.email}
          </Text>
          <Text style={styles.note}>{FR.account.emailHint}</Text>
        </View>
        {props.notificationItem !== null && (
          <NotificationCard
            isEnabling={props.isEnablingNotifications}
            item={props.notificationItem}
            onEnable={props.onEnableNotifications}
            onOpenSettings={props.onOpenPhoneSettings}
            scope={SCOPE}
          />
        )}
        {props.error !== null && (
          <ActionErrorBanner message={props.error} testID={`${SCOPE}.error_banner`} />
        )}
        <Button
          isLoading={props.isSigningOut}
          label={FR.account.signOut}
          onPress={props.onSignOut}
          testID={`${SCOPE}.sign_out_button`}
          variant={ButtonVariant.OUTLINE}
        />
        <Button
          label={FR.report.open}
          onPress={props.onReport}
          testID={`${SCOPE}.report_button`}
          variant={ButtonVariant.TEXT}
        />
        <Button
          label={FR.terms.open}
          onPress={props.onOpenTerms}
          testID={`${SCOPE}.terms_button`}
          variant={ButtonVariant.TEXT}
        />
        <Button
          label={FR.privacy.open}
          onPress={props.onOpenPrivacyPolicy}
          testID={`${SCOPE}.privacy_button`}
          variant={ButtonVariant.TEXT}
        />
        <View style={styles.deleteContainer}>
          <Button
            isDisabled={props.isSigningOut}
            label={FR.account.delete}
            onPress={props.onOpenDeleteAccount}
            testID={`${SCOPE}.delete_button`}
            variant={ButtonVariant.TEXT}
          />
          <Text style={styles.deleteNote}>{FR.account.deleteHint}</Text>
        </View>
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
