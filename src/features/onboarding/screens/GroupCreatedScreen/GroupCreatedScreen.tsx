import { GroupCreatedView } from './GroupCreatedView';
import { useGroupCreatedViewModel } from './hooks/useGroupCreatedViewModel';
import { useCreatedGroup } from '../../../../state';

/**
 * Container of the screen that shares the code of the first group of an account: wires its
 * ViewModel to its View. Once dismissed, the account moves on to the app.
 */
export const GroupCreatedScreen = () => {
  const created = useCreatedGroup();
  const viewModel = useGroupCreatedViewModel(created.createdGroup);

  return <GroupCreatedView {...viewModel} onContinue={created.dismiss} />;
};
