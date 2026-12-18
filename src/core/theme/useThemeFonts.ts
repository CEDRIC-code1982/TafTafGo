import { useFonts } from 'expo-font';

import { FONT_FACES } from './fonts';

/**
 * Loads the font faces of the type styles. Returns true once they are ready, or once loading
 * failed: the app then renders with the system font rather than staying on the splash screen.
 */
export const useThemeFonts = (): boolean => {
  const [areLoaded, error] = useFonts(FONT_FACES);

  return areLoaded || error !== null;
};
