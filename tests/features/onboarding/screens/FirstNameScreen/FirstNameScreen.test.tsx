import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { FirstNameScreen } from '@/features/onboarding/screens/FirstNameScreen';

describe('FirstNameScreen', () => {
  it('saves the typed first name', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.setFirstName.mockReturnValue(okAsync({ firstName: 'Léa' }));

    await render(<FirstNameScreen />, { wrapper });
    await fireEvent.changeText(screen.getByTestId('first_name.first_name_input'), 'Léa');
    await fireEvent.press(screen.getByTestId('first_name.submit_button'));

    await waitFor(() => expect(profileService.setFirstName).toHaveBeenCalledWith('Léa'));
  });
});
