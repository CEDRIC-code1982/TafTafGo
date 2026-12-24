import { renderHook, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../utils/fakeServices';
import { useSession } from '@/state';

describe('useSession', () => {
  it('reads the session kept on the device', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(aSession()));
  });

  it('reads null when nobody is signed in', async () => {
    const { wrapper } = createAuthStateWrapper();

    const { result } = await renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.data).toBeNull());
  });
});
