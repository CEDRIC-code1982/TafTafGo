import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { PasswordForm } from './components/PasswordForm';
import { getStyles } from './styles';
import { SignInStatus, type SignInViewModel } from './types';
import { AppMark } from '../../../../components/AppMark';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { LaunchReveal } from '../../../../components/LaunchReveal';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'sign_in';
const MARK_SIZE = 72;
const MAIL_ICON_SIZE = 24;
// Android resizes the window for the keyboard on its own; iOS needs the form pushed up.
const KEYBOARD_BEHAVIOR = Platform.OS === 'ios' ? 'padding' : undefined;

type SignInViewProps = SignInViewModel;

/** Pure view of the sign-in screen (design/screens/Connexion.html): props in, actions out. */
export const SignInView = (props: SignInViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderSent = () => (
    <View style={styles.sentContainer}>
      <View style={styles.sentCard} testID={`${SCOPE}.sent_card`}>
        <Svg fill="none" height={MAIL_ICON_SIZE} viewBox="0 0 24 24" width={MAIL_ICON_SIZE}>
          <Rect
            height={14}
            rx={3}
            stroke={theme.color.success}
            strokeWidth={2}
            width={18}
            x={3}
            y={5}
          />
          <Path
            d="M3 8l9 6 9-6"
            stroke={theme.color.success}
            strokeLinecap="round"
            strokeWidth={2}
          />
        </Svg>
        <View style={styles.sentTextContainer}>
          <Text style={styles.sentTitle}>{FR.signIn.sentTitle}</Text>
          <Text style={styles.caption}>{FR.signIn.sentText}</Text>
        </View>
      </View>
      <Field
        autoComplete="one-time-code"
        error={props.codeError}
        isDisabled={props.status === SignInStatus.VERIFYING}
        keyboardType="number-pad"
        label={FR.signIn.codeLabel}
        maxLength={props.codeLength}
        onChangeText={props.onChangeCode}
        onSubmitEditing={props.onVerify}
        testID={`${SCOPE}.code`}
        textContentType="oneTimeCode"
        value={props.code}
      />
      <Button
        isLoading={props.status === SignInStatus.VERIFYING}
        label={FR.signIn.verify}
        onPress={props.onVerify}
        testID={`${SCOPE}.verify_button`}
      />
      <Button
        label={FR.signIn.resend}
        onPress={props.onChangeAddress}
        testID={`${SCOPE}.change_address_button`}
        variant={ButtonVariant.TEXT}
      />
    </View>
  );

  const renderLegal = () => (
    <>
      <Text style={styles.help}>{FR.signIn.adultsOnly}</Text>
      <Button
        label={FR.privacy.open}
        onPress={props.onOpenPrivacyPolicy}
        testID={`${SCOPE}.privacy_button`}
        variant={ButtonVariant.TEXT}
      />
      {props.privacyError !== undefined && (
        <Text style={styles.sendError} testID={`${SCOPE}.privacy_error`}>
          {props.privacyError}
        </Text>
      )}
    </>
  );

  const renderSubmit = () => (
    <View style={styles.submitContainer}>
      <Button
        isLoading={props.status === SignInStatus.SENDING}
        label={FR.signIn.submit}
        onPress={props.onSubmit}
        testID={`${SCOPE}.submit_button`}
      />
      {props.sendError !== undefined && (
        <Text style={styles.sendError} testID={`${SCOPE}.send_error`}>
          {props.sendError}
        </Text>
      )}
      <Text style={styles.help}>{FR.signIn.help}</Text>
      {renderLegal()}
    </View>
  );

  const renderPassword = () => (
    <View style={styles.submitContainer}>
      <PasswordForm
        error={props.passwordError}
        isVerifying={props.status === SignInStatus.VERIFYING}
        onChangePassword={props.onChangePassword}
        onVerify={props.onVerifyPassword}
        password={props.password}
        scope={SCOPE}
      />
      {renderLegal()}
    </View>
  );

  // Once the code is sent, the field to type it takes the place of the button. A demonstration
  // address never gets there: its password is asked for at once.
  const renderAction = () => {
    if (props.isPasswordRequired) {
      return renderPassword();
    }
    if (props.status === SignInStatus.SENT || props.status === SignInStatus.VERIFYING) {
      return renderSent();
    }

    return renderSubmit();
  };

  return (
    <KeyboardAvoidingView
      behavior={KEYBOARD_BEHAVIOR}
      style={styles.mainContainer}
      testID={`${SCOPE}.screen`}
    >
      <LaunchReveal order={0} style={styles.introContainer}>
        <AppMark size={MARK_SIZE} />
        <Text accessibilityRole="header" style={styles.title}>
          {FR.signIn.title}
        </Text>
        <Text style={styles.subtitle}>{FR.signIn.subtitle}</Text>
      </LaunchReveal>
      <LaunchReveal order={1} style={styles.formContainer}>
        <Field
          autoComplete="email"
          error={props.emailError}
          isDisabled={props.status !== SignInStatus.EDITING}
          keyboardType="email-address"
          label={FR.signIn.emailLabel}
          onBlur={props.onBlurEmail}
          onChangeText={props.onChangeEmail}
          onSubmitEditing={props.onSubmit}
          testID={`${SCOPE}.email`}
          textContentType="emailAddress"
          value={props.email}
        />
        {renderAction()}
      </LaunchReveal>
      <StatusBar style="light" />
    </KeyboardAvoidingView>
  );
};
