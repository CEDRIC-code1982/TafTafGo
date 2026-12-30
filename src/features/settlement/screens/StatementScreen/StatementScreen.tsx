import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useStatementViewModel } from './hooks/useStatementViewModel';
import { StatementView } from './StatementView';
import type { RootStackParamList } from '../../../../navigation/types';

type StatementScreenProps = NativeStackScreenProps<RootStackParamList, 'Statement'>;

/** Container of the modal that creates the statement of a month: wires its ViewModel to its View. */
export const StatementScreen = (props: StatementScreenProps) => {
  const params = props.route.params;
  const viewModel = useStatementViewModel(params.groupId, params.month);
  // Leaving while the statement is being created would not stop it: the share sheet would open
  // later over another screen, and a failure would show nowhere.
  usePreventRemove(viewModel.isCreating, () => undefined);

  return <StatementView {...viewModel} onClose={() => props.navigation.goBack()} />;
};
