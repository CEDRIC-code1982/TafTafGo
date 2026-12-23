import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { CreateGroupView } from './CreateGroupView';
import { useCreateGroupViewModel } from './hooks/useCreateGroupViewModel';
import type { RootStackParamList } from '../../../../navigation/types';

type CreateGroupScreenProps = NativeStackScreenProps<RootStackParamList, 'CreateGroup'>;

/** Container of the group creation screen: wires its ViewModel to its View, and goes back. */
export const CreateGroupScreen = (props: CreateGroupScreenProps) => {
  const viewModel = useCreateGroupViewModel();

  return <CreateGroupView {...viewModel} onBack={() => props.navigation.goBack()} />;
};
