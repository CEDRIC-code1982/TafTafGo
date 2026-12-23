import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { useProposeTripViewModel } from './hooks/useProposeTripViewModel';
import { ProposeTripView } from './ProposeTripView';
import { FR } from '../../../../locales';
import type { RootStackParamList } from '../../../../navigation/types';
import type { TripChange } from '../../../../types/tripChange';

type ProposeTripScreenProps = NativeStackScreenProps<RootStackParamList, 'ProposeTrip'>;

/**
 * Container of « Je conduis »: wires its ViewModel to its View. Closing goes back to the day;
 * once the trip is offered, changed or cancelled, the day confirms it, or « Ma semaine » shows it
 * when the form was opened from there. Cancelling a trip asks for a confirmation first, in a
 * native alert.
 */
export const ProposeTripScreen = (props: ProposeTripScreenProps) => {
  const handleDone = (tripChange: TripChange) => {
    if (props.route.params?.origin === 'Week') {
      props.navigation.popTo('Tabs', { screen: 'Week' });

      return;
    }
    props.navigation.popTo('Tabs', { screen: 'Today', params: { tripChange } });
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
