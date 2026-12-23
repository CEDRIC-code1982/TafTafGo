import { useTodayViewModel } from './hooks/useTodayViewModel';
import { TodayView } from './TodayView';

/** Container of the screen of the day: wires its ViewModel to its View. */
export const TodayScreen = () => {
  const viewModel = useTodayViewModel();

  return <TodayView {...viewModel} />;
};
