import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useJoinGroupViewModel } from './hooks/useJoinGroupViewModel';
import { JoinGroupView } from './JoinGroupView';
import type { RootStackParamList } from '../../../../navigation/types';

type JoinGroupScreenProps = NativeStackScreenProps<RootStackParamList, 'JoinGroup'>;

/**
 * Container of the join screen: wires its ViewModel to its View, and opens group creation and the
 * account.
 */
export const JoinGroupScreen = (props: JoinGroupScreenProps) => {
  const viewModel = useJoinGroupViewModel();

  return (
    <JoinGroupView
      {...viewModel}
      onCreateGroup={() => props.navigation.navigate('CreateGroup')}
      onOpenAccount={() => props.navigation.navigate('Account')}
    />
  );
};
