import { render, screen } from '@testing-library/react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { GroupCreatedScreen } from '@/features/onboarding/screens/GroupCreatedScreen';

describe('GroupCreatedScreen', () => {
  it('shows no code when no group was just created', async () => {
    const { wrapper } = createAccountStateWrapper();

    await render(<GroupCreatedScreen />, { wrapper });

    expect(screen.getByTestId('group_created.screen')).toBeTruthy();
    expect(screen.queryByTestId('group_created.code')).toBeNull();
  });
});
