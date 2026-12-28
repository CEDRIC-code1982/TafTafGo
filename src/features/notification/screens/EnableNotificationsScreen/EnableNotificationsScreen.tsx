import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { EnableNotificationsView } from './EnableNotificationsView';
import { useEnableNotificationsViewModel } from './hooks/useEnableNotificationsViewModel';
import type { RootStackParamList } from '../../../../navigation/types';

type EnableNotificationsScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'EnableNotifications'
>;

/** Container of the invitation: whatever the answer, it goes back to where the user was. */
export const EnableNotificationsScreen = (props: EnableNotificationsScreenProps) => {
  const handleClose = () => props.navigation.goBack();
  const viewModel = useEnableNotificationsViewModel({
    audience: props.route.params.audience,
    onDone: handleClose,
  });

  return <EnableNotificationsView {...viewModel} onClose={handleClose} />;
};
