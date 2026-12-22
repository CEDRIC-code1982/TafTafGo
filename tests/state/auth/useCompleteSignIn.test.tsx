import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../utils/fakeServices';
import { useCompleteSignIn, useSession } from '@/state';
import { AuthErrorCode } from '@taftafgo/domain/types';

const useSessionAndSignIn = () => ({ session: useSession(), completeSignIn: useCompleteSignIn() });

describe('useCompleteSignIn', () => {
  it('makes the new session the session of the app', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toBeNull());
    await act(() => result.current.completeSignIn.mutateAsync('code-1'));

    expect(authService.completeSignIn).toHaveBeenCalledWith('code-1');
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
  });

  it('leaves nobody signed in when the link does not work', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(errAsync({ code: AuthErrorCode.INVALID_LINK }));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await act(async () => {
      result.current.completeSignIn.mutate('code-1');
    });

    await waitFor(() =>
      expect(result.current.completeSignIn.error).toEqual({ code: AuthErrorCode.INVALID_LINK }),
    );
    expect(result.current.session.data).toBeNull();
  });
});
