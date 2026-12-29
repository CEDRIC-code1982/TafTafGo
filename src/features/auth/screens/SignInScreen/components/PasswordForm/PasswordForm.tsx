import { View } from 'react-native';

import { getStyles } from './styles';
import { Button } from '../../../../../../components/Button';
import { Field } from '../../../../../../components/Field';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';

interface PasswordFormProps {
  password: string;
  error?: string;
  isVerifying: boolean;
  /** Scope of the testIDs, e.g. `sign_in`. */
  scope: string;
  onChangePassword: (password: string) => void;
  onVerify: () => void;
}

/** The password of a demonstration account, in place of the button that sends a code. */
export const PasswordForm = (props: PasswordFormProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      <Field
        autoComplete="current-password"
        error={props.error}
        help={FR.signIn.passwordHelp}
        isDisabled={props.isVerifying}
        isSecret
        label={FR.signIn.passwordLabel}
        onChangeText={props.onChangePassword}
        onSubmitEditing={props.onVerify}
        testID={`${props.scope}.password`}
        textContentType="password"
        value={props.password}
      />
      <Button
        isLoading={props.isVerifying}
        label={FR.signIn.verify}
        onPress={props.onVerify}
        testID={`${props.scope}.password_submit_button`}
      />
    </View>
  );
};
