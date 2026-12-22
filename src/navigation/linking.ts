import type { LinkingOptions } from '@react-navigation/native';

import type { RootStackParamList } from './types';
import { APP_SCHEME, SIGN_IN_CALLBACK_PATH } from '../core/deepLinks';

/**
 * Links that open a screen: the sign-in link leads to SignInCallback, its query string (`code`,
 * or the server's error) becoming the screen's params.
 */
export const LINKING: LinkingOptions<RootStackParamList> = {
  prefixes: [`${APP_SCHEME}://`],
  config: {
    screens: {
      SignInCallback: SIGN_IN_CALLBACK_PATH,
    },
  },
};
