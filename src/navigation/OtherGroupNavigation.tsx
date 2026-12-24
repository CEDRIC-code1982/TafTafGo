import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { getScreenOptions } from './screenOptions';
import type { OtherGroupParamList } from './types';
import { useTheme } from '../core/theme';
import { CreateOtherGroupScreen } from '../features/onboarding/screens/CreateGroupScreen';
import { OtherGroupCreatedScreen } from '../features/onboarding/screens/GroupCreatedScreen';
import { JoinOtherGroupScreen } from '../features/onboarding/screens/JoinGroupScreen';

const Stack = createNativeStackNavigator<OtherGroupParamList>();

/**
 * The modal that joins or creates another group, over the tabs. It reuses the screens of the
 * account setup, but moves on by navigation calls: the setup itself is over.
 */
export const OtherGroupNavigation = () => {
  const theme = useTheme();

  return (
    <Stack.Navigator screenOptions={getScreenOptions(theme)}>
      <Stack.Screen component={JoinOtherGroupScreen} name="JoinOtherGroup" />
      <Stack.Screen component={CreateOtherGroupScreen} name="CreateOtherGroup" />
      <Stack.Screen component={OtherGroupCreatedScreen} name="OtherGroupCreated" />
    </Stack.Navigator>
  );
};
