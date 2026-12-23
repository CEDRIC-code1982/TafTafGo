import { View } from 'react-native';

import { getStyles } from './styles';
import type { FirstNameViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { OnboardingLayout } from '../../components/OnboardingLayout';

const SCOPE = 'first_name';

type FirstNameViewProps = FirstNameViewModel;

/** Pure view of the first-name screen, the first step of a new account. */
export const FirstNameView = (props: FirstNameViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <OnboardingLayout scope={SCOPE} text={FR.firstName.text} title={FR.firstName.title}>
      <Field
        autoCapitalize="words"
        autoComplete="given-name"
        error={props.error}
        isDisabled={props.isSaving}
        label={FR.firstName.label}
        maxLength={props.maxLength}
        onChangeText={props.onChangeFirstName}
        onSubmitEditing={props.onSubmit}
        testID={`${SCOPE}.first_name`}
        textContentType="givenName"
        value={props.firstName}
      />
      <Button
        isLoading={props.isSaving}
        label={FR.firstName.submit}
        onPress={props.onSubmit}
        testID={`${SCOPE}.submit_button`}
      />
      <View style={styles.footerContainer}>
        <Button
          isLoading={props.isSigningOut}
          label={FR.account.signOut}
          onPress={props.onSignOut}
          testID={`${SCOPE}.sign_out_button`}
          variant={ButtonVariant.TEXT}
        />
      </View>
    </OnboardingLayout>
  );
};
