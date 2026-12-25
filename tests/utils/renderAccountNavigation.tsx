import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import type { ComponentType, ReactNode } from 'react';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { AccountNavigation } from '@/navigation/AccountNavigation';

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

/** Renders the modal « Mon compte » alone, with the insets the root navigator gives it in the app. */
export const renderAccountNavigation = (wrapper: ComponentType<{ children: ReactNode }>) =>
  render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <NavigationContainer>
        <AccountNavigation />
      </NavigationContainer>
    </SafeAreaProvider>,
    { wrapper },
  );
