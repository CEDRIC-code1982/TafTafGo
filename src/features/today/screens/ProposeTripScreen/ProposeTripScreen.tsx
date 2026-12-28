import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { useProposeTripViewModel } from './hooks/useProposeTripViewModel';
import { ProposeTripView } from './ProposeTripView';
import { FR } from '../../../../locales';
import type { RootStackParamList } from '../../../../navigation/types';
import { NotificationAudience } from '../../../../types/notificationAudience';
import { TripChangeKind, type TripChange } from '../../../../types/tripChange';
import { useOfferNotifications } from '../../../notification';

type ProposeTripScreenProps = NativeStackScreenProps<RootStackParamList, 'ProposeTrip'>;

/**
 * Container of « Je conduis »: wires its ViewModel to its View. Closing goes back to the day;
 * once the trip is offered, changed or cancelled, the day confirms it, or « Ma semaine » shows it
 * when the form was opened from there. A trip just offered is also the moment to offer the
 * notifications. Cancelling a trip asks for a confirmation first, in a native alert.
 */
export const ProposeTripScreen = (props: ProposeTripScreenProps) => {
  const offerNotifications = useOfferNotifications();

  const closeForm = (tripChange: TripChange) => {
    if (props.route.params?.origin === 'Week') {
      props.navigation.popTo('Tabs', { screen: 'Week' });

      return;
    }
    props.navigation.popTo('Tabs', { screen: 'Today', params: { tripChange } });
  };

  const handleDone = (tripChange: TripChange) => {
    // The form first: the invitation then opens over the tabs, and closes back on them.
    closeForm(tripChange);
    if (tripChange.kind === TripChangeKind.PROPOSED) {
      offerNotifications(NotificationAudience.DRIVER);
    }
  };

  const viewModel = useProposeTripViewModel({
    initialDate: props.route.params?.date,
    onDone: handleDone,
  });

  const handleCancelTrip = () => {
    Alert.alert(FR.editTrip.cancelTitle, viewModel.cancelWarning, [
      { text: FR.editTrip.cancelDismiss, style: 'cancel' },
      { text: FR.editTrip.cancelConfirm, style: 'destructive', onPress: viewModel.onCancelTrip },
    ]);
  };

  return (
    <ProposeTripView
      {...viewModel}
      onCancelTrip={handleCancelTrip}
      onClose={() => props.navigation.goBack()}
    />
  );
};
