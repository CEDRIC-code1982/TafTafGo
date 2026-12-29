import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useFocusEffect, type CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { BalancesView } from './BalancesView';
import { useBalancesViewModel } from './hooks/useBalancesViewModel';
import { FR } from '../../../../locales';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';
import { PaymentAction } from '../../../../state';
import { NotificationAudience } from '../../../../types/notificationAudience';
import { useOfferNotifications } from '../../../notification';
import type { TransferItem } from '../../types';

type BalancesScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Balances'>,
  NativeStackScreenProps<RootStackParamList>
>;

/** The « Soldes » tab: where the user stands this month, and who pays whom for the closed ones. */
export const BalancesScreen = (props: BalancesScreenProps) => {
  const viewModel = useBalancesViewModel(props.route.params?.groupId);
  const offerNotifications = useOfferNotifications();
  const isPaymentDue = viewModel.isPaymentDue;

  // Money to pay back is what a notification would have told: a good moment to offer them. Only
  // while the tab is in front, never over a modal opened from it.
  useFocusEffect(
    useCallback(() => {
      if (isPaymentDue) {
        offerNotifications(NotificationAudience.PASSENGER);
      }
    }, [isPaymentDue, offerNotifications]),
  );

  const handleAnswer = (transfer: TransferItem, action: PaymentAction) => {
    // Nobody is left to correct it: closing a transfer with a deleted account asks first too.
    if (transfer.isToCloseAlone) {
      Alert.alert(FR.balances.closeTitle, FR.balances.closeText, [
        { text: FR.balances.closeCancel, style: 'cancel' },
        {
          text: FR.balances.closeValidate,
          onPress: () => viewModel.onUpdatePayment(transfer.id, action),
        },
      ]);

      return;
    }
    if (action !== PaymentAction.CONFIRM) {
      viewModel.onUpdatePayment(transfer.id, action);

      return;
    }
    // Nothing undoes a confirmation: it names the person and the amount first.
    Alert.alert(
      FR.balances.confirmTitle,
      FR.balances.confirmText(transfer.debtor.name, transfer.amount),
      [
        { text: FR.balances.confirmCancel, style: 'cancel' },
        {
          text: FR.balances.confirmValidate,
          onPress: () => viewModel.onUpdatePayment(transfer.id, action),
        },
      ],
    );
  };

  return (
    <BalancesView
      groups={viewModel.groups}
      isRefreshing={viewModel.isRefreshing}
      onAnswer={handleAnswer}
      onOpenPastMonths={(groupId) => props.navigation.navigate('PastMonths', { groupId })}
      onOpenTrips={(groupId, month) => props.navigation.navigate('MonthTrips', { groupId, month })}
      onRefresh={viewModel.onRefresh}
      onSelectGroup={(groupId) => props.navigation.setParams({ groupId })}
      pastMonthsGroupId={viewModel.pastMonthsGroupId}
      state={viewModel.state}
    />
  );
};
