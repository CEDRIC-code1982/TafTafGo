import { FirstNameView } from './FirstNameView';
import { useFirstNameViewModel } from './hooks/useFirstNameViewModel';

/** Container of the first-name screen: wires its ViewModel to its View. */
export const FirstNameScreen = () => {
  const viewModel = useFirstNameViewModel();

  return <FirstNameView {...viewModel} />;
};
