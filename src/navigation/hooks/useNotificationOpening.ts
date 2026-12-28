import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useEffect } from 'react';

import { useMyGroups, useRefreshNotifiedData } from '../../state';
import type { RootStackParamList } from '../types';
import { NotificationScreen, type NotificationTarget } from '@taftafgo/domain/types';

interface NotificationOpeningParams {
  /** Where the notification just tapped leads, null when there is none. */
  target: NotificationTarget | null;
  /** The screens of the app are there: the account is loaded and has a first name and a group. */
  isReady: boolean;
  onHandled: () => void;
}

/**
 * Opens the screen of the notification just tapped, once the app can show it: a notification that
 * started the app waits for the account to load. A notification of a group the user has left, or
 * was removed from, only opens the app.
 *
 * Both screens go back to the one already open rather than stack a second one, `pop` closing what
 * is over it: the user has just asked for that screen, and it has to be the one in front.
 */
export const useNotificationOpening = (params: NotificationOpeningParams) => {
  const { target, isReady, onHandled } = params;
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { data: groups, isFetching } = useMyGroups();
  const refreshNotifiedData = useRefreshNotifiedData();

  useEffect(() => {
    if (target === null || !isReady || groups === undefined) {
      return;
    }
    const isMember = groups.some((group) => group.id === target.groupId);
    // The groups kept on the phone may be older than the last one joined: wait for the server.
    if (!isMember && isFetching) {
      return;
    }
    onHandled();
    if (!isMember) {
      return;
    }
    refreshNotifiedData(target.screen);
    if (target.screen === NotificationScreen.DAY) {
      // The day shows the cars of every group of the user, under the name of each one.
      navigation.navigate('Day', { date: target.date }, { pop: true });

      return;
    }
    navigation.navigate(
      'Tabs',
      { screen: 'Balances', params: { groupId: target.groupId } },
      { pop: true },
    );
  }, [groups, isFetching, isReady, navigation, onHandled, refreshNotifiedData, target]);
};
