import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useProposeTripViewModel } from './hooks/useProposeTripViewModel';
import { ProposeTripView } from './ProposeTripView';
import type { RootStackParamList } from '../../../../navigation/types';

type ProposeTripScreenProps = NativeStackScreenProps<RootStackParamList, 'ProposeTrip'>;

/**
 * Container of « Je conduis »: wires its ViewModel to its View. Closing goes back to the day;
 * once the trip is taken, the day shows which day it was offered for.
 */
export const ProposeTripScreen = (props: ProposeTripScreenProps) => {
  const viewModel = useProposeTripViewModel((date) =>
    props.navigation.popTo('Today', { proposedDate: date }),
  );

  return <ProposeTripView {...viewModel} onClose={() => props.navigation.goBack()} />;
};
