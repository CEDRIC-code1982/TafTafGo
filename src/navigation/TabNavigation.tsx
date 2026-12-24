import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BalancesTabIcon,
  GroupTabIcon,
  TodayTabIcon,
  WeekTabIcon,
  type TabIconProps,
} from './components/TabIcon';
import { getStyles } from './styles';
import type { TabParamList } from './types';
import { useTheme } from '../core/theme';
import { GroupScreen } from '../features/group/screens/GroupScreen';
import { BalancesScreen } from '../features/settlement/screens/BalancesScreen';
import { TodayScreen } from '../features/today/screens/TodayScreen';
import { WeekScreen } from '../features/week/screens/WeekScreen';
import { FR } from '../locales';
import { usePaymentsToHandleCount } from '../state';

const Tab = createBottomTabNavigator<TabParamList>();

const SCOPE = 'tabs';
const ICON_SIZE = 24;

const renderTodayIcon = (icon: TabIconProps) => (
  <TodayTabIcon color={icon.color} size={ICON_SIZE} />
);

const renderWeekIcon = (icon: TabIconProps) => <WeekTabIcon color={icon.color} size={ICON_SIZE} />;

const renderBalancesIcon = (icon: TabIconProps) => (
  <BalancesTabIcon color={icon.color} size={ICON_SIZE} />
);

const renderGroupIcon = (icon: TabIconProps) => (
  <GroupTabIcon color={icon.color} size={ICON_SIZE} />
);

/** The app of a member of a group, one tab per screen. It opens on the trips of the day. */
export const TabNavigation = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = getStyles(theme, insets.bottom);
  const toHandleCount = usePaymentsToHandleCount();
  const badge = toHandleCount > 0 ? toHandleCount : undefined;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        sceneStyle: styles.scene,
        tabBarActiveTintColor: theme.color.primary,
        tabBarInactiveTintColor: theme.color.inkMuted,
        // On a tablet the label would otherwise sit beside the icon.
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
      }}
    >
      <Tab.Screen
        component={TodayScreen}
        name="Today"
        options={{
          title: FR.tabs.today,
          tabBarButtonTestID: `${SCOPE}.today_tab`,
          tabBarIcon: renderTodayIcon,
        }}
      />
      <Tab.Screen
        component={WeekScreen}
        name="Week"
        options={{
          title: FR.tabs.week,
          tabBarButtonTestID: `${SCOPE}.week_tab`,
          tabBarIcon: renderWeekIcon,
        }}
      />
      <Tab.Screen
        component={BalancesScreen}
        name="Balances"
        options={{
          title: FR.tabs.balances,
          tabBarAccessibilityLabel:
            badge === undefined ? undefined : FR.tabs.balancesToHandle(badge),
          tabBarBadge: badge,
          tabBarBadgeStyle: styles.tabBadge,
          tabBarButtonTestID: `${SCOPE}.balances_tab`,
          tabBarIcon: renderBalancesIcon,
        }}
      />
      <Tab.Screen
        component={GroupScreen}
        name="Group"
        options={{
          title: FR.tabs.group,
          tabBarButtonTestID: `${SCOPE}.group_tab`,
          tabBarIcon: renderGroupIcon,
        }}
      />
    </Tab.Navigator>
  );
};
