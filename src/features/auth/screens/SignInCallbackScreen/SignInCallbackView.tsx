import { ActivityIndicator, Text, View } from 'react-native';

import { getStyles } from './styles';
import { SignInCallbackStatus } from './types';
import { Button } from '../../../../components/Button';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'sign_in_callback';

interface SignInCallbackViewProps {
  status: SignInCallbackStatus;
  onRetry: () => void;
  onBackToSignIn: () => void;
}

interface FailureContent {
  title: string;
  text: string;
}

const FAILURES: Record<
  Exclude<SignInCallbackStatus, typeof SignInCallbackStatus.PENDING>,
  FailureContent
> = {
  [SignInCallbackStatus.OFFLINE]: {
    title: FR.signInCallback.offlineTitle,
    text: FR.signInCallback.offlineText,
  },
  [SignInCallbackStatus.INVALID_LINK]: {
    title: FR.signInCallback.invalidLinkTitle,
    text: FR.signInCallback.invalidLinkText,
  },
  [SignInCallbackStatus.UNEXPECTED]: {
    title: FR.signInCallback.unexpectedTitle,
    text: FR.signInCallback.unexpectedText,
  },
};

/** Pure view of the screen a sign-in link opens: a spinner, then why it failed and what to do. */
export const SignInCallbackView = (props: SignInCallbackViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderAction = () => {
    if (props.status === SignInCallbackStatus.OFFLINE) {
      return (
        <Button
          label={FR.signInCallback.retry}
          onPress={props.onRetry}
          testID={`${SCOPE}.retry_button`}
        />
      );
    }

    return (
      <Button
        label={FR.signInCallback.backToSignIn}
        onPress={props.onBackToSignIn}
        testID={`${SCOPE}.back_to_sign_in_button`}
      />
    );
  };

  const renderContent = () => {
    if (props.status === SignInCallbackStatus.PENDING) {
      return (
        <View style={styles.pendingContainer} testID={`${SCOPE}.pending`}>
          <ActivityIndicator color={theme.color.primary} />
          <Text style={styles.text}>{FR.signInCallback.pending}</Text>
        </View>
      );
    }
    const failure = FAILURES[props.status];

    return (
      <View style={styles.failureContainer} testID={`${SCOPE}.failure`}>
        <Text accessibilityRole="header" style={styles.title}>
          {failure.title}
        </Text>
        <Text style={styles.text}>{failure.text}</Text>
        {renderAction()}
      </View>
    );
  };

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      {renderContent()}
    </View>
  );
};
