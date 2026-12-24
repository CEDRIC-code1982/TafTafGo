import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { GroupCreatedView } from './GroupCreatedView';
import { useGroupCreatedViewModel } from './hooks/useGroupCreatedViewModel';
import type { OtherGroupParamList, RootStackParamList } from '../../../../navigation/types';

type OtherGroupCreatedScreenProps = CompositeScreenProps<
  NativeStackScreenProps<OtherGroupParamList, 'OtherGroupCreated'>,
  NativeStackScreenProps<RootStackParamList>
>;

/**
 * Container of the screen that shares the code of another group than the first one, in a modal
 * over the tabs: going on closes the modal on the new group.
 */
export const OtherGroupCreatedScreen = (props: OtherGroupCreatedScreenProps) => {
  const group = props.route.params.group;
  const viewModel = useGroupCreatedViewModel(group);

  const handleContinue = () =>
    props.navigation.popTo('Tabs', { screen: 'Group', params: { groupId: group.groupId } });

  return <GroupCreatedView {...viewModel} onContinue={handleContinue} />;
};
