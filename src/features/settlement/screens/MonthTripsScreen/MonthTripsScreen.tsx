import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useMonthTripsViewModel } from './hooks/useMonthTripsViewModel';
import { MonthTripsView } from './MonthTripsView';
import type { RootStackParamList } from '../../../../navigation/types';

type MonthTripsScreenProps = NativeStackScreenProps<RootStackParamList, 'MonthTrips'>;

/** Container of the modal of my trips of a month: wires its ViewModel to its View. */
export const MonthTripsScreen = (props: MonthTripsScreenProps) => {
  const params = props.route.params;
  const viewModel = useMonthTripsViewModel(params.groupId, params.month);

  return (
    <MonthTripsView
      {...viewModel}
      onClose={() => props.navigation.goBack()}
      onCreateStatement={() => props.navigation.navigate('Statement', params)}
    />
  );
};
