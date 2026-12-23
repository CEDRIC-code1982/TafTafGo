import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { useValidateTripViewModel } from './hooks/useValidateTripViewModel';
import { ValidateTripView } from './ValidateTripView';
import { FR } from '../../../../locales';
import type { RootStackParamList } from '../../../../navigation/types';

type ValidateTripScreenProps = NativeStackScreenProps<RootStackParamList, 'ValidateTrip'>;

/**
 * Container of « Valider le trajet »: wires its ViewModel to its View. Once the trip is validated,
 * corrected or cancelled, the day confirms it. Saying that nobody rode, or that the trip did not
 * take place, asks for a confirmation first, in a native alert.
 */
export const ValidateTripScreen = (props: ValidateTripScreenProps) => {
  const viewModel = useValidateTripViewModel({
    tripId: props.route.params.tripId,
    date: props.route.params.date,
    onDone: (tripChange) =>
      props.navigation.popTo('Tabs', { screen: 'Today', params: { tripChange } }),
  });

  const handleSubmit = () => {
    if (!viewModel.isAloneConfirmationNeeded) {
      viewModel.onSubmit();

      return;
    }
    Alert.alert(FR.validateTrip.aloneTitle, FR.validateTrip.aloneText, [
      { text: FR.validateTrip.aloneDismiss, style: 'cancel' },
      { text: FR.validateTrip.aloneConfirm, onPress: viewModel.onSubmit },
    ]);
  };

  const handleCancelTrip = () => {
    Alert.alert(FR.validateTrip.notHeldTitle, FR.validateTrip.notHeldText, [
      { text: FR.validateTrip.notHeldDismiss, style: 'cancel' },
      {
        text: FR.validateTrip.notHeldConfirm,
        style: 'destructive',
        onPress: viewModel.onCancelTrip,
      },
    ]);
  };

  return (
    <ValidateTripView
      {...viewModel}
      onCancelTrip={handleCancelTrip}
      onClose={() => props.navigation.goBack()}
      onSubmit={handleSubmit}
    />
  );
};
