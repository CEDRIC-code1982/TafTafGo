import { HomeView } from './HomeView';
import { useHomeViewModel } from './hooks/useHomeViewModel';

/** Container of the home screen: wires its ViewModel to its View. */
export const HomeScreen = () => {
  const viewModel = useHomeViewModel();

  return <HomeView state={viewModel.state} />;
};
