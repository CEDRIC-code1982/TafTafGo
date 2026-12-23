import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';

import type { Theme } from '../types/theme';

/** Options shared by the stacks: each screen draws its own title, on the colour of the app. */
export const getScreenOptions = (theme: Theme): NativeStackNavigationOptions => ({
  headerShown: false,
  contentStyle: { backgroundColor: theme.color.surfaceApp },
});
