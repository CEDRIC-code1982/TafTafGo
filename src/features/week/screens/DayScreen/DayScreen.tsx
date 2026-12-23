import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { DayView } from './DayView';
import { useDayViewModel } from './hooks/useDayViewModel';
import type { RootStackParamList } from '../../../../navigation/types';

type DayScreenProps = NativeStackScreenProps<RootStackParamList, 'Day'>;

/** Container of the modal of a day: wires its ViewModel to its View, and opens the trip forms. */
export const DayScreen = (props: DayScreenProps) => {
  const date = props.route.params.date;
  const viewModel = useDayViewModel({
    date,
    onValidateTrip: (trip) =>
      props.navigation.navigate('ValidateTrip', { tripId: trip.id, date: trip.date }),
  });

  // The same form offers a trip and changes the one the user drives that day.
  const handleOpenForm = () => {
    props.navigation.navigate('ProposeTrip', { date, origin: 'Week' });
  };

  return (
    <DayView
      {...viewModel}
      onClose={() => props.navigation.goBack()}
      onEdit={handleOpenForm}
      onPropose={handleOpenForm}
    />
  );
};
