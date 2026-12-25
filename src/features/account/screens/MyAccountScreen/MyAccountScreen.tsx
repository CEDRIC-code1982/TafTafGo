import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useMyAccountViewModel } from './hooks/useMyAccountViewModel';
import { MyAccountView } from './MyAccountView';
import type { AccountParamList, RootStackParamList } from '../../../../navigation/types';

type MyAccountScreenProps = CompositeScreenProps<
  NativeStackScreenProps<AccountParamList, 'MyAccount'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** Signing out needs no navigation: the root swaps its screens once the session is over. */
export const MyAccountScreen = (props: MyAccountScreenProps) => {
  const viewModel = useMyAccountViewModel();

  return (
    <MyAccountView
      {...viewModel}
      onClose={() => props.navigation.goBack()}
      onOpenDeleteAccount={() => props.navigation.navigate('DeleteAccount')}
    />
  );
};
