import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTodayViewModel } from './hooks/useTodayViewModel';
import { TodayView } from './TodayView';
import type { RootStackParamList } from '../../../../navigation/types';

type TodayScreenProps = NativeStackScreenProps<RootStackParamList, 'Today'>;

/** Container of the screen of the day: wires its ViewModel to its View and to the navigation. */
export const TodayScreen = (props: TodayScreenProps) => {
  const viewModel = useTodayViewModel(props.route.params?.proposedDate);

  const handlePropose = () => {
    props.navigation.setParams({ proposedDate: undefined });
    props.navigation.navigate('ProposeTrip');
  };

  return (
    <TodayView
      {...viewModel}
      onDismissProposed={() => props.navigation.setParams({ proposedDate: undefined })}
      onPropose={handlePropose}
    />
  );
};
