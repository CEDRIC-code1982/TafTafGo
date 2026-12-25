import { usePreventRemove, type CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { DeleteAccountView } from './DeleteAccountView';
import { useDeleteAccountViewModel } from './hooks/useDeleteAccountViewModel';
import { FR } from '../../../../locales';
import type { AccountParamList, RootStackParamList } from '../../../../navigation/types';

type DeleteAccountScreenProps = CompositeScreenProps<
  NativeStackScreenProps<AccountParamList, 'DeleteAccount'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** The root is back on the sign-in screen by then: only an alert can still say it is done. */
const showDeleted = () => {
  Alert.alert(FR.deleteAccount.doneTitle, undefined, [{ text: FR.deleteAccount.doneClose }]);
};

export const DeleteAccountScreen = (props: DeleteAccountScreenProps) => {
  const viewModel = useDeleteAccountViewModel({ onDeleted: showDeleted });
  // Leaving while the deletion runs would hide its failure: it could be taken for done.
  usePreventRemove(viewModel.isDeleting, () => undefined);

  const handleAskDelete = () => {
    Alert.alert(FR.deleteAccount.confirmTitle, FR.deleteAccount.confirmText, [
      { text: FR.deleteAccount.confirmCancel, style: 'cancel' },
      { text: FR.deleteAccount.confirmValidate, style: 'destructive', onPress: viewModel.onDelete },
    ]);
  };

  return (
    <DeleteAccountView
      error={viewModel.error}
      isDeleting={viewModel.isDeleting}
      onAskDelete={handleAskDelete}
      onClose={() => props.navigation.goBack()}
      state={viewModel.state}
    />
  );
};
