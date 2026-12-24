import { Text } from 'react-native';

import { getStyles } from './styles';
import type { CreateGroupViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { OnboardingLayout } from '../../components/OnboardingLayout';

const SCOPE = 'create_group';

interface CreateGroupViewProps extends CreateGroupViewModel {
  onBack: () => void;
  /** Closes the modal that creates another group, which comes with a warning. */
  onClose?: () => void;
}

/** Pure view of the group creation screen: the name of the group, then its creation. */
export const CreateGroupView = (props: CreateGroupViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <OnboardingLayout
      onClose={props.onClose}
      scope={SCOPE}
      text={FR.createGroup.text}
      title={FR.createGroup.title}
    >
      <Field
        autoCapitalize="sentences"
        error={props.error}
        isDisabled={props.isCreating}
        label={FR.createGroup.label}
        maxLength={props.maxLength}
        onChangeText={props.onChangeName}
        onSubmitEditing={props.onSubmit}
        testID={`${SCOPE}.name`}
        value={props.name}
      />
      <Button
        isLoading={props.isCreating}
        label={FR.createGroup.submit}
        onPress={props.onSubmit}
        testID={`${SCOPE}.submit_button`}
      />
      {props.onClose !== undefined && (
        <Text style={styles.warning} testID={`${SCOPE}.warning`}>
          {FR.createGroup.otherWarning}
        </Text>
      )}
      <Button
        isDisabled={props.isCreating}
        label={FR.createGroup.back}
        onPress={props.onBack}
        testID={`${SCOPE}.back_button`}
        variant={ButtonVariant.TEXT}
      />
    </OnboardingLayout>
  );
};
