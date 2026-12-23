import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { CreateGroupView } from './CreateGroupView';
import { useCreateGroupViewModel } from './hooks/useCreateGroupViewModel';
import type { OtherGroupParamList, RootStackParamList } from '../../../../navigation/types';
import type { NewGroup } from '../../../../state';

type CreateOtherGroupScreenProps = CompositeScreenProps<
  NativeStackScreenProps<OtherGroupParamList, 'CreateOtherGroup'>,
  NativeStackScreenProps<RootStackParamList>
>;

/**
 * Container of the group creation screen for someone who already has a group, in a modal over the
 * tabs: once created, the code to share takes the place of the form.
 */
export const CreateOtherGroupScreen = (props: CreateOtherGroupScreenProps) => {
  // The group exists: going back to a form or to an invitation code would make no sense.
  const showCreatedGroup = (group: NewGroup) =>
    props.navigation.reset({
      index: 0,
      routes: [{ name: 'OtherGroupCreated', params: { group } }],
    });

  const viewModel = useCreateGroupViewModel({ onCreated: showCreatedGroup });

  return (
    <CreateGroupView
      {...viewModel}
      onBack={() => props.navigation.goBack()}
      onClose={() => props.navigation.popTo('Tabs')}
    />
  );
};
