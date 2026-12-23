import type { CreateGroupViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { FR } from '../../../../locales';
import { OnboardingLayout } from '../../components/OnboardingLayout';

const SCOPE = 'create_group';

interface CreateGroupViewProps extends CreateGroupViewModel {
  onBack: () => void;
}

/** Pure view of the group creation screen: the name of the group, then its creation. */
export const CreateGroupView = (props: CreateGroupViewProps) => (
  <OnboardingLayout scope={SCOPE} text={FR.createGroup.text} title={FR.createGroup.title}>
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
    <Button
      isDisabled={props.isCreating}
      label={FR.createGroup.back}
      onPress={props.onBack}
      testID={`${SCOPE}.back_button`}
      variant={ButtonVariant.TEXT}
    />
  </OnboardingLayout>
);
