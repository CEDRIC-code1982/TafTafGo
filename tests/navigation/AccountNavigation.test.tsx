import { fireEvent, screen } from '@testing-library/react-native';

import { createAccountStateWrapper } from '../utils/fakeServices';
import { renderAccountNavigation } from '../utils/renderAccountNavigation';

describe('AccountNavigation', () => {
  it('goes from the account to the deletion, and back', async () => {
    await renderAccountNavigation(createAccountStateWrapper().wrapper);

    await fireEvent.press(await screen.findByTestId('my_account.delete_button'));
    await fireEvent.press(await screen.findByTestId('delete_account.close_button'));

    expect(await screen.findByTestId('my_account.screen')).toBeTruthy();
    expect(screen.queryByTestId('delete_account.screen')).toBeNull();
  });
});
