// First on purpose: a crash while the other modules load must be reported too.
import './src/crashReporting';

import { registerRootComponent } from 'expo';

import { App } from './App';

// Registers App as the 'main' component, in Expo Go as well as in native builds.
registerRootComponent(App);
