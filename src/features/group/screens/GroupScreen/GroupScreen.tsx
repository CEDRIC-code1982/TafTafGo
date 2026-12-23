import { Alert } from 'react-native';

import { GroupView } from './GroupView';
import { useGroupViewModel } from './hooks/useGroupViewModel';
import { FR } from '../../../../locales';

/**
 * Container of the screen of a group: wires its ViewModel to its View. Replacing a code that
 * still works asks for a confirmation first, in a native alert: the colleagues who have not used
 * it yet would be turned away.
 */
export const GroupScreen = () => {
  const viewModel = useGroupViewModel();

  const handleReplace = () => {
    Alert.alert(FR.invitation.replaceTitle, FR.invitation.replaceWarning, [
      { text: FR.invitation.replaceDismiss, style: 'cancel' },
      { text: FR.invitation.replaceConfirm, style: 'destructive', onPress: viewModel.onRenew },
    ]);
  };

  return <GroupView {...viewModel} onReplace={handleReplace} />;
};
