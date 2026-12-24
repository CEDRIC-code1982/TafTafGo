import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { errAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { renderAccountNavigation } from '../../../../utils/renderAccountNavigation';
import { DomainErrorCode } from '@taftafgo/domain/types';

const renderMyAccount = async () => {
  const state = createAccountStateWrapper();
  await renderAccountNavigation(state.wrapper);
  await screen.findByTestId('my_account.screen');

  return state;
};

describe('MyAccountScreen', () => {
  it('signs out from the button', async () => {
    const { authService } = await renderMyAccount();

    await fireEvent.press(screen.getByTestId('my_account.sign_out_button'));

    await waitFor(() => expect(authService.signOut).toHaveBeenCalledTimes(1));
  });

  it('stays open and says why when the sign-out fails', async () => {
    const { authService } = await renderMyAccount();
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await fireEvent.press(screen.getByTestId('my_account.sign_out_button'));

    expect(await screen.findByTestId('my_account.error_banner')).toBeTruthy();
    expect(screen.getByTestId('my_account.screen')).toBeTruthy();
  });

  it('opens the summary of the deletion', async () => {
    await renderMyAccount();

    await fireEvent.press(screen.getByTestId('my_account.delete_button'));

    expect(await screen.findByTestId('delete_account.screen')).toBeTruthy();
  });
});
