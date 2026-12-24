import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useJoinGroupViewModel } from './hooks/useJoinGroupViewModel';
import { JoinGroupView } from './JoinGroupView';
import type { OtherGroupParamList, RootStackParamList } from '../../../../navigation/types';

type JoinOtherGroupScreenProps = CompositeScreenProps<
  NativeStackScreenProps<OtherGroupParamList, 'JoinOtherGroup'>,
  NativeStackScreenProps<RootStackParamList>
>;

/**
 * Container of the join screen for someone who already has a group, in a modal over the tabs:
 * once joined, the modal closes on the new group.
 */
export const JoinOtherGroupScreen = (props: JoinOtherGroupScreenProps) => {
  const viewModel = useJoinGroupViewModel({
    onJoined: (groupId) => props.navigation.popTo('Tabs', { screen: 'Group', params: { groupId } }),
  });

  return (
    <JoinGroupView
      {...viewModel}
      onClose={() => props.navigation.popTo('Tabs')}
      onCreateGroup={() => props.navigation.navigate('CreateOtherGroup')}
    />
  );
};
