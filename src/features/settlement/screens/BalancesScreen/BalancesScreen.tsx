import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Alert } from 'react-native';

import { BalancesView } from './BalancesView';
import { useBalancesViewModel } from './hooks/useBalancesViewModel';
import type { TransferItem } from './types';
import { FR } from '../../../../locales';
import type { TabParamList } from '../../../../navigation/types';
import { PaymentAction } from '../../../../state';

type BalancesScreenProps = BottomTabScreenProps<TabParamList, 'Balances'>;

/** The « Soldes » tab: where the user stands this month, and who pays whom for the closed ones. */
export const BalancesScreen = (props: BalancesScreenProps) => {
  const viewModel = useBalancesViewModel(props.route.params?.groupId);

  const handleAnswer = (transfer: TransferItem, action: PaymentAction) => {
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
      onRefresh={viewModel.onRefresh}
      onSelectGroup={(groupId) => props.navigation.setParams({ groupId })}
      state={viewModel.state}
    />
  );
};
