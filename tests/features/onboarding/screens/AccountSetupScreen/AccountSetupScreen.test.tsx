import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { AccountSetupScreen } from '@/features/onboarding/screens/AccountSetupScreen';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('AccountSetupScreen', () => {
  it('loads the account again when the user retries', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await render(<AccountSetupScreen />, { wrapper });
    profileService.getMyProfile.mockReturnValue(okAsync({ firstName: 'Léa' }));
    await fireEvent.press(await screen.findByTestId('account_setup.retry_button'));

    await waitFor(() => expect(profileService.getMyProfile).toHaveBeenCalledTimes(2));
  });
});
