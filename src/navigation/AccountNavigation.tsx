import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getScreenOptions } from './screenOptions';
import type { AccountParamList } from './types';
import { useTheme } from '../core/theme';
import { DeleteAccountScreen } from '../features/account/screens/DeleteAccountScreen';
import { MyAccountScreen } from '../features/account/screens/MyAccountScreen';

const Stack = createNativeStackNavigator<AccountParamList>();

/**
 * The modal « Mon compte », over the tabs or the account setup: signing out and deleting the
 * account must stay within reach without a first name or a group.
 */
export const AccountNavigation = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const baseOptions = getScreenOptions(theme);
  // An iOS modal is a card below the status bar; on Android it is a full page, drawn under it.
  const paddingTop = Platform.OS === 'android' ? insets.top : 0;

  return (
    <Stack.Navigator
      screenOptions={{ ...baseOptions, contentStyle: [baseOptions.contentStyle, { paddingTop }] }}
    >
      <Stack.Screen component={MyAccountScreen} name="MyAccount" />
      <Stack.Screen component={DeleteAccountScreen} name="DeleteAccount" />
    </Stack.Navigator>
  );
};
