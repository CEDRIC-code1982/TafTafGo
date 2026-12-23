import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useTodayViewModel } from './hooks/useTodayViewModel';
import { TodayView } from './TodayView';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';
import type { LocalDate } from '@taftafgo/domain/types';

type TodayScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Today'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** Container of the screen of the day: wires its ViewModel to its View and to the navigation. */
export const TodayScreen = (props: TodayScreenProps) => {
  const dismissConfirmation = () => props.navigation.setParams({ tripChange: undefined });

  // The confirmation of the previous change goes as the form opens again. Without a date, the
  // form opens on the first day the user does not drive yet.
  const openTripForm = (date?: LocalDate) => {
    dismissConfirmation();
    props.navigation.navigate('ProposeTrip', { date });
  };

  const viewModel = useTodayViewModel({
    tripChange: props.route.params?.tripChange,
    onEditTrip: openTripForm,
  });

  return (
    <TodayView
      {...viewModel}
      onDismissConfirmation={dismissConfirmation}
      onPropose={() => openTripForm()}
    />
  );
};
