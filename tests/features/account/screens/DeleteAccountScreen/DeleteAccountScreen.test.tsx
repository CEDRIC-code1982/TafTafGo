import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Alert } from 'react-native';

import { aGroupDeparture } from '../../../../utils/accountFixtures';
import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { renderAccountNavigation } from '../../../../utils/renderAccountNavigation';
import { FR } from '@/locales';
import { DomainErrorCode } from '@taftafgo/domain/types';

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

const renderDeleteAccount = async () => {
  const state = createAccountStateWrapper();
  state.accountService.previewDeletion.mockReturnValue(okAsync([aGroupDeparture()]));
  await renderAccountNavigation(state.wrapper);
  await fireEvent.press(await screen.findByTestId('my_account.delete_button'));
  await fireEvent.press(await screen.findByTestId('delete_account.delete_button'));

  return state;
};

/** Presses a button of the confirmation, which is the first alert shown. */
const pressConfirmation = async (label: string) => {
  const buttons = alert.mock.calls[0]?.[2] ?? [];
  await act(async () => {
    buttons.find((button) => button.text === label)?.onPress?.();
  });
};

describe('DeleteAccountScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks for a confirmation before deleting', async () => {
    const { accountService } = await renderDeleteAccount();

    expect(alert).toHaveBeenCalledWith(
      FR.deleteAccount.confirmTitle,
      FR.deleteAccount.confirmText,
      expect.any(Array),
    );
    expect(accountService.deleteMyAccount).not.toHaveBeenCalled();
  });

  it('deletes nothing when the user keeps the account', async () => {
    const { accountService } = await renderDeleteAccount();

    await pressConfirmation(FR.deleteAccount.confirmCancel);

    expect(accountService.deleteMyAccount).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('deletes once confirmed, then says it is done', async () => {
    const { accountService } = await renderDeleteAccount();

    await pressConfirmation(FR.deleteAccount.confirmValidate);

    await waitFor(() => {
      expect(alert).toHaveBeenLastCalledWith(FR.deleteAccount.doneTitle, undefined, [
        { text: FR.deleteAccount.doneClose },
      ]);
    });
    expect(accountService.deleteMyAccount).toHaveBeenCalledTimes(1);
  });

  it('cannot be left while the deletion runs', async () => {
    const { accountService } = await renderDeleteAccount();
    accountService.deleteMyAccount.mockReturnValue(new ResultAsync(new Promise(() => undefined)));
    await pressConfirmation(FR.deleteAccount.confirmValidate);
    // The call starts before the screen shows it: the way out is only closed once it does.
    await waitFor(() => expect(screen.getByTestId('delete_account.keep_button')).toBeDisabled());

    await fireEvent.press(screen.getByTestId('delete_account.close_button'));

    expect(screen.getByTestId('delete_account.screen')).toBeTruthy();
    expect(screen.queryByTestId('my_account.screen')).toBeNull();
  });

  it('stays open and says why when the deletion fails', async () => {
    const { accountService } = await renderDeleteAccount();
    accountService.deleteMyAccount.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await pressConfirmation(FR.deleteAccount.confirmValidate);

    expect(await screen.findByTestId('delete_account.delete_error_banner')).toBeTruthy();
    expect(alert).toHaveBeenCalledTimes(1);
  });
});
