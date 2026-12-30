import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';
import { Linking } from 'react-native';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { SUPPORT_EMAIL, TERMS_URL } from '@/core/webPages';
import { useFirstNameViewModel } from '@/features/onboarding/screens/FirstNameScreen/hooks/useFirstNameViewModel';
import { FR } from '@/locales';
import { ProfileErrorCode } from '@taftafgo/domain/types';

describe('useFirstNameViewModel', () => {
  it('asks for a first name before saving anything', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useFirstNameViewModel(), { wrapper });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.firstName.required));
    expect(profileService.setFirstName).not.toHaveBeenCalled();
  });

  it('saves the first name without its surrounding spaces', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.setFirstName.mockReturnValue(okAsync({ firstName: 'Léa' }));

    const { result } = await renderHook(() => useFirstNameViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeFirstName(' Léa ');
    });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(profileService.setFirstName).toHaveBeenCalledWith('Léa'));
    expect(result.current.firstName).toBe(' Léa ');
  });

  it('shows the refusal of the server, then drops it once the name changes', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.setFirstName.mockReturnValue(
      errAsync({ code: ProfileErrorCode.INVALID_FIRST_NAME }),
    );

    const { result } = await renderHook(() => useFirstNameViewModel(), { wrapper });
    await act(async () => {
      result.current.onChangeFirstName('Léa');
    });
    await act(async () => {
      result.current.onSubmit();
    });
    await waitFor(() => expect(result.current.error).toBe(FR.firstName.invalid(SUPPORT_EMAIL)));
    await act(async () => {
      result.current.onChangeFirstName('Lea');
    });

    await waitFor(() => expect(result.current.error).toBeUndefined());
  });

  it('opens the terms of use, and says when it could not', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const { wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useFirstNameViewModel(), { wrapper });
    expect(result.current.termsError).toBeUndefined();

    await act(async () => {
      result.current.onOpenTerms();
    });

    await waitFor(() => expect(result.current.termsError).toBe(FR.terms.openFailed));
    expect(openURL).toHaveBeenCalledWith(TERMS_URL);
    openURL.mockRestore();
  });
});
