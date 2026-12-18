import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { bootstrap } from './src/bootstrap';
import { useThemeFonts } from './src/core/theme';
import { HomeScreen } from './src/features/home/screens/HomeScreen';
import { ConfigErrorScreen } from './src/features/startup/screens/ConfigErrorScreen';
import { StateProvider } from './src/state';

const bootstrapResult = bootstrap();

// The native splash stays up until the fonts are ready, so that no text shows in the system font
// first. Failing to hold it only costs that flash of fallback text.
SplashScreen.preventAutoHideAsync().catch(() => false);

export const App = () => {
  const areFontsReady = useThemeFonts();

  useEffect(() => {
    if (areFontsReady) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [areFontsReady]);

  if (!areFontsReady) {
    return null;
  }

  return bootstrapResult.match(
    (context) => (
      <StateProvider services={context.services}>
        <HomeScreen />
      </StateProvider>
    ),
    (error) => <ConfigErrorScreen issues={error.issues} />,
  );
};
