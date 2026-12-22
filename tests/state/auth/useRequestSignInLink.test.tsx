import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync } from 'neverthrow';

import { createAuthStateWrapper } from '../../utils/fakeServices';
import { useRequestSignInLink } from '@/state';
import { AuthErrorCode } from '@taftafgo/domain/types';

describe('useRequestSignInLink', () => {
  it('sends the link to the given address', async () => {
    const { authService, wrapper } = createAuthStateWrapper();

    const { result } = await renderHook(() => useRequestSignInLink(), { wrapper });
    await act(() => result.current.mutateAsync('lea@example.com'));

    expect(authService.requestSignInLink).toHaveBeenCalledWith('lea@example.com');
  });

  it('exposes the error of the service', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.requestSignInLink.mockReturnValue(
      errAsync({ code: AuthErrorCode.TOO_MANY_REQUESTS }),
    );

    const { result } = await renderHook(() => useRequestSignInLink(), { wrapper });
    await act(async () => {
      result.current.mutate('lea@example.com');
    });

    await waitFor(() =>
      expect(result.current.error).toEqual({ code: AuthErrorCode.TOO_MANY_REQUESTS }),
    );
  });
});
