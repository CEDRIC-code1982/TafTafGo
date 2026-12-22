import { getStateFromPath } from '@react-navigation/native';

import { SIGN_IN_REDIRECT_URL } from '@/core/deepLinks';
import { LINKING } from '@/navigation/linking';

describe('LINKING', () => {
  it('opens the app on its own scheme only', () => {
    expect(SIGN_IN_REDIRECT_URL.startsWith(LINKING.prefixes[0] ?? '')).toBe(true);
    expect(LINKING.prefixes).toHaveLength(1);
  });

  it('leads a sign-in link to its screen, with the code it carries', () => {
    const path = SIGN_IN_REDIRECT_URL.replace(LINKING.prefixes[0] ?? '', '');

    const state = getStateFromPath(`${path}?code=code-1`, LINKING.config);

    expect(state?.routes[0]).toEqual(
      expect.objectContaining({ name: 'SignInCallback', params: { code: 'code-1' } }),
    );
  });
});
