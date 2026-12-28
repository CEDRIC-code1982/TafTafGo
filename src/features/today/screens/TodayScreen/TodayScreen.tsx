import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTodayViewModel } from './hooks/useTodayViewModel';
import { TodayView } from './TodayView';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';
import { NotificationAudience } from '../../../../types/notificationAudience';
import { useOfferNotifications } from '../../../notification';
import type { LocalDate, Trip } from '@taftafgo/domain/types';

type TodayScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Today'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** Container of the screen of the day: wires its ViewModel to its View and to the navigation. */
export const TodayScreen = (props: TodayScreenProps) => {
  const offerNotifications = useOfferNotifications();
  const dismissConfirmation = () => props.navigation.setParams({ tripChange: undefined });

  // The confirmation of the previous change goes as the form opens again. Without a date, the
  // form opens on the first day the user does not drive yet.
  const openTripForm = (date?: LocalDate) => {
    dismissConfirmation();
    props.navigation.navigate('ProposeTrip', { date });
  };

  const openValidation = (trip: Trip) => {
    dismissConfirmation();
    props.navigation.navigate('ValidateTrip', { tripId: trip.id, date: trip.date });
  };

  const offerNotificationsToPassenger = () => {
    // The seat takes a moment to be saved: a form may have been opened in the meantime.
    if (props.navigation.isFocused()) {
      offerNotifications(NotificationAudience.PASSENGER);
    }
  };

  const viewModel = useTodayViewModel({
    tripChange: props.route.params?.tripChange,
    onEditTrip: openTripForm,
    onValidateTrip: openValidation,
    onSeatTaken: offerNotificationsToPassenger,
  });

  return (
    <TodayView
      {...viewModel}
      onDismissConfirmation={dismissConfirmation}
      onPropose={() => openTripForm()}
    />
  );
};
