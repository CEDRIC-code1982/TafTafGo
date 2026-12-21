import { render, screen } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../utils/fakeServices';
import { RootNavigation } from '@/navigation';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('RootNavigation', () => {
  it('shows the sign-in when nobody is signed in', async () => {
    const { wrapper } = createAuthStateWrapper();

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
    expect(screen.queryByTestId('home.screen')).toBeNull();
  });

  it('shows the sign-in when the session cannot be read', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
  });

  it('shows the app to a signed-in user', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(okAsync(aSession()));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('home.screen')).toBeTruthy();
    expect(screen.queryByTestId('sign_in.screen')).toBeNull();
  });
});
