import { createContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/**
 * Clock of the reveal, in milliseconds since the splash started to open on the first screen.
 * Null outside of the app's launch (a screen rendered on its own): everything then shows at once.
 */
export const LaunchRevealContext = createContext<SharedValue<number> | null>(null);
