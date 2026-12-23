import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';
import { Text } from 'react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { GroupCreatedScreen } from '@/features/onboarding/screens/GroupCreatedScreen';
import { useCreateGroup } from '@/state';
import { toGroupId } from '@taftafgo/domain/types';

/** The screen next to a button that creates a group, as the screen before it does. */
const CreationAndScreen = () => {
  const create = useCreateGroup();

  return (
    <>
      <Text onPress={() => create.mutate('Les Lève-tôt')} testID="test.create_button">
        Créer
      </Text>
      <GroupCreatedScreen />
    </>
  );
};

describe('GroupCreatedScreen', () => {
  it('shows no code when no group was just created', async () => {
    const { wrapper } = createAccountStateWrapper();

    await render(<GroupCreatedScreen />, { wrapper });

    expect(screen.getByTestId('group_created.screen')).toBeTruthy();
    expect(screen.queryByTestId('group_created.code')).toBeNull();
  });

  it('shows the code of the group just created, and forgets it once the user moves on', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(
      okAsync({
        groupId: toGroupId('group-1')._unsafeUnwrap(),
        invitation: { code: 'ABCD2345', expiresAt: '2026-12-30T08:00:00Z' },
      }),
    );
    await render(<CreationAndScreen />, { wrapper });

    await act(() => fireEvent.press(screen.getByTestId('test.create_button')));
    expect(await screen.findByTestId('group_created.code')).toHaveTextContent('ABCD-2345');
    await fireEvent.press(screen.getByTestId('group_created.continue_button'));

    await waitFor(() => expect(screen.queryByTestId('group_created.code')).toBeNull());
  });
});
