import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { FirstNameView } from './FirstNameView';
import { useFirstNameViewModel } from './hooks/useFirstNameViewModel';
import type { RootStackParamList } from '../../../../navigation/types';

type FirstNameScreenProps = NativeStackScreenProps<RootStackParamList, 'FirstName'>;

/** Container of the first-name screen: wires its ViewModel to its View, and opens the account. */
export const FirstNameScreen = (props: FirstNameScreenProps) => {
  const viewModel = useFirstNameViewModel();

  return (
    <FirstNameView {...viewModel} onOpenAccount={() => props.navigation.navigate('Account')} />
  );
};
