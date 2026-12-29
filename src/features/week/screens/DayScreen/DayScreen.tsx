import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { DayView } from './DayView';
import { useDayViewModel } from './hooks/useDayViewModel';
import type { RootStackParamList } from '../../../../navigation/types';
import { NotificationAudience } from '../../../../types/notificationAudience';
import { useOfferNotifications } from '../../../notification';

type DayScreenProps = NativeStackScreenProps<RootStackParamList, 'Day'>;

/** Container of the modal of a day: wires its ViewModel to its View, and opens the trip forms. */
export const DayScreen = (props: DayScreenProps) => {
  const date = props.route.params.date;
  const offerNotifications = useOfferNotifications();

  const offerNotificationsToPassenger = () => {
    // The seat takes a moment to be saved: a form may have been opened in the meantime.
    if (props.navigation.isFocused()) {
      offerNotifications(NotificationAudience.PASSENGER);
    }
  };

  const viewModel = useDayViewModel({
    date,
    onValidateTrip: (trip) =>
      props.navigation.navigate('ValidateTrip', { tripId: trip.id, date: trip.date }),
    onSeatTaken: offerNotificationsToPassenger,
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
