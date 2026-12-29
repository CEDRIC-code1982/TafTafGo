import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { usePastMonthsViewModel } from './hooks/usePastMonthsViewModel';
import { PastMonthsView } from './PastMonthsView';
import type { RootStackParamList } from '../../../../navigation/types';

type PastMonthsScreenProps = NativeStackScreenProps<RootStackParamList, 'PastMonths'>;

/** Container of the modal of the closed months: wires its ViewModel to its View. */
export const PastMonthsScreen = (props: PastMonthsScreenProps) => {
  const groupId = props.route.params.groupId;
  const viewModel = usePastMonthsViewModel(groupId);

  return (
    <PastMonthsView
      {...viewModel}
      onClose={() => props.navigation.goBack()}
      onOpenTrips={(month) => props.navigation.navigate('MonthTrips', { groupId, month })}
    />
  );
};
