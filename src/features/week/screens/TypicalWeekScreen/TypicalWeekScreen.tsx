import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTypicalWeekViewModel } from './hooks/useTypicalWeekViewModel';
import { TypicalWeekView } from './TypicalWeekView';
import type { RootStackParamList } from '../../../../navigation/types';

type TypicalWeekScreenProps = NativeStackScreenProps<RootStackParamList, 'TypicalWeek'>;

/** Container of « Ma semaine type »: wires its ViewModel to its View, and closes once saved. */
export const TypicalWeekScreen = (props: TypicalWeekScreenProps) => {
  const viewModel = useTypicalWeekViewModel({ onDone: () => props.navigation.goBack() });

  return <TypicalWeekView {...viewModel} onClose={() => props.navigation.goBack()} />;
};
