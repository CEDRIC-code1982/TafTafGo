import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { bootstrap } from './src/bootstrap';
import { useThemeFonts } from './src/core/theme';
import { SplashGate } from './src/features/startup/components/SplashGate';
import { ConfigErrorScreen } from './src/features/startup/screens/ConfigErrorScreen';
import { RootNavigation } from './src/navigation';
import { StateProvider } from './src/state';

const bootstrapResult = bootstrap();

// The native splash stays up until the fonts are ready, so that no text shows in the system font
// first. Failing to hold it only costs that flash of fallback text.
SplashScreen.preventAutoHideAsync().catch(() => false);
// The animated splash starts from the same picture: a fade between the two (Android's default)
// would only show the still mark over the moving one.
SplashScreen.setOptions({ duration: 0, fade: false });

const hideNativeSplash = () => {
  SplashScreen.hideAsync().catch(() => undefined);
};

// Outlives App, as the process does: Android can recreate the activity, hence App, without a
// cold start.
let hasSplashPlayed = false;

const rememberSplash = () => {
  hasSplashPlayed = true;
};

export const App = () => {
  const areFontsReady = useThemeFonts();
  const [isNavigationReady, setIsNavigationReady] = useState(false);

  // A build without a valid configuration goes straight to its error, without the animation.
  useEffect(() => {
    if (areFontsReady && bootstrapResult.isErr()) {
      hideNativeSplash();
    }
  }, [areFontsReady]);

  if (!areFontsReady) {
    return null;
  }

  return bootstrapResult.match(
    (context) => (
      <StateProvider services={context.services}>
        <SplashGate
          hasPlayed={hasSplashPlayed}
          isAppReady={isNavigationReady}
          onSplashOver={rememberSplash}
          onSplashShown={hideNativeSplash}
        >
          <RootNavigation onReady={() => setIsNavigationReady(true)} />
        </SplashGate>
      </StateProvider>
    ),
    (error) => <ConfigErrorScreen issues={error.issues} />,
  );
};
