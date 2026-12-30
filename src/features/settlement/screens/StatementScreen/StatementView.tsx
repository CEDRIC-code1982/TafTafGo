import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';

import { getStyles } from './styles';
import type { StatementViewModel } from './types';
import { ActionErrorBanner } from '../../../../components/ActionErrorBanner';
import { Button } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';

const SCOPE = 'statement';
const KEYBOARD_BEHAVIOR = Platform.OS === 'ios' ? 'padding' : undefined;

interface StatementViewProps extends StatementViewModel {
  onClose: () => void;
}

/**
 * Pure view of « Créer mon relevé »: the two names the statement needs, what becomes of them and
 * of the document, then its creation.
 */
export const StatementView = (props: StatementViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <KeyboardAvoidingView
      behavior={KEYBOARD_BEHAVIOR}
      style={styles.mainContainer}
      testID={`${SCOPE}.screen`}
    >
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <FormHeader onClose={props.onClose} scope={SCOPE} title={props.title} />
        <Text style={styles.note} testID={`${SCOPE}.names_note`}>
          {FR.statement.namesHelp}
        </Text>
        <Field
          autoCapitalize="words"
          autoComplete="name"
          error={props.employeeError}
          isDisabled={props.isCreating}
          label={FR.statement.employeeLabel}
          maxLength={props.maxLength}
          onChangeText={props.onChangeEmployeeName}
          testID={`${SCOPE}.employee`}
          textContentType="name"
          value={props.employeeName}
        />
        <Field
          autoCapitalize="words"
          error={props.employerError}
          isDisabled={props.isCreating}
          label={FR.statement.employerLabel}
          maxLength={props.maxLength}
          onChangeText={props.onChangeEmployerName}
          onSubmitEditing={props.onSubmit}
          testID={`${SCOPE}.employer`}
          textContentType="organizationName"
          value={props.employerName}
        />
        <Text style={styles.note} testID={`${SCOPE}.hand_over_note`}>
          {FR.statement.handOver}
        </Text>
        {props.error !== null && (
          <ActionErrorBanner message={props.error} testID={`${SCOPE}.error_banner`} />
        )}
        <Button
          isLoading={props.isCreating}
          label={FR.statement.submit}
          onPress={props.onSubmit}
          testID={`${SCOPE}.submit_button`}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
};
