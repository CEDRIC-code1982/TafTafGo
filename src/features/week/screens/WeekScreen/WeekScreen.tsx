import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useWeekViewModel } from './hooks/useWeekViewModel';
import { WeekView } from './WeekView';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';

type WeekScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Week'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** Container of « Ma semaine »: wires its ViewModel to its View, and opens the modals. */
export const WeekScreen = (props: WeekScreenProps) => {
  const viewModel = useWeekViewModel();

  return (
    <WeekView
      {...viewModel}
      onOpenDay={(date) => props.navigation.navigate('Day', { date })}
      onOpenTypicalWeek={() => props.navigation.navigate('TypicalWeek')}
      onPropose={(date) => props.navigation.navigate('ProposeTrip', { date, origin: 'Week' })}
    />
  );
};
