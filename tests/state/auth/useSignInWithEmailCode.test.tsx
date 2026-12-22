import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../utils/fakeServices';
import { useSession, useSignInWithEmailCode } from '@/state';
import { AuthErrorCode } from '@taftafgo/domain/types';

const useSessionAndSignIn = () => ({
  session: useSession(),
  signInWithEmailCode: useSignInWithEmailCode(),
});

describe('useSignInWithEmailCode', () => {
  it('makes the new session the session of the app', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithEmailCode.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toBeNull());
    await act(() =>
      result.current.signInWithEmailCode.mutateAsync({
        email: 'lea@example.com',
        code: '012345',
      }),
    );

    expect(authService.signInWithEmailCode).toHaveBeenCalledWith('lea@example.com', '012345');
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
  });

  it('leaves nobody signed in when the code does not work', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithEmailCode.mockReturnValue(errAsync({ code: AuthErrorCode.INVALID_CODE }));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await act(async () => {
      result.current.signInWithEmailCode.mutate({ email: 'lea@example.com', code: '000000' });
    });

    await waitFor(() =>
      expect(result.current.signInWithEmailCode.error).toEqual({
        code: AuthErrorCode.INVALID_CODE,
      }),
    );
    expect(result.current.session.data).toBeNull();
  });
});
