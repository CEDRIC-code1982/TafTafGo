import { GroupCreatedView } from './GroupCreatedView';
import { useGroupCreatedViewModel } from './hooks/useGroupCreatedViewModel';

/** Container of the screen that shares the code of a new group: wires its ViewModel to its View. */
export const GroupCreatedScreen = () => {
  const viewModel = useGroupCreatedViewModel();

  return <GroupCreatedView {...viewModel} />;
};
