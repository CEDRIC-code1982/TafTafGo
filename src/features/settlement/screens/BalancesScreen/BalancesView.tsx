import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { ClosedMonthSection } from './components/ClosedMonthSection';
import { OpenMonthCard } from './components/OpenMonthCard';
import { getStyles } from './styles';
import type { BalancesContent, BalancesViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { GroupPicker } from '../../../../components/GroupPicker';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import type { TransferActionItem, TransferItem } from '../../types';
import type { GroupId, LocalMonth } from '@taftafgo/domain/types';

const SCOPE = 'balances';
const SKELETONS = [
  { id: 'month', height: 168 },
  { id: 'first_transfer', height: 120 },
  { id: 'second_transfer', height: 88 },
];

type BalancesViewProps = Omit<BalancesViewModel, 'isPaymentDue' | 'onUpdatePayment'> & {
  onSelectGroup: (groupId: string) => void;
  /** Opens the user's trips of a month. */
  onOpenTrips: (groupId: GroupId, month: LocalMonth) => void;
  /** Opens every closed month of a group. */
  onOpenPastMonths: (groupId: GroupId) => void;
  onAnswer: (transfer: TransferItem, action: TransferActionItem['action']) => void;
};

/** Where the user stands this month, then the transfers of the closed months. */
export const BalancesView = (props: BalancesViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const pastMonthsGroupId = props.pastMonthsGroupId;

  const renderLoading = () => (
    <View style={styles.listContainer}>
      {SKELETONS.map((skeleton) => (
        <Skeleton
          height={skeleton.height}
          key={skeleton.id}
          testID={`${SCOPE}.skeleton_${skeleton.id}`}
          width="100%"
        />
      ))}
    </View>
  );

  const renderReady = (content: BalancesContent) => (
    <View style={styles.listContainer} testID={`${SCOPE}.list`}>
      {content.openMonths.map((month) => (
        <OpenMonthCard
          key={month.id}
          month={month}
          onOpenTrips={() => props.onOpenTrips(month.groupId, month.id)}
          scope={SCOPE}
        />
      ))}
      {content.closedMonths.map((month) => (
        <ClosedMonthSection
          key={month.id}
          month={month}
          onAnswer={props.onAnswer}
          onOpenTrips={() => props.onOpenTrips(month.groupId, month.id)}
          scope={SCOPE}
        />
      ))}
      {pastMonthsGroupId !== null && (
        <Button
          label={FR.balances.seePastMonths}
          onPress={() => props.onOpenPastMonths(pastMonthsGroupId)}
          testID={`${SCOPE}.past_months_button`}
          variant={ButtonVariant.TEXT}
        />
      )}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            onRefresh={props.onRefresh}
            refreshing={props.isRefreshing}
            tintColor={theme.color.primary}
          />
        }
        testID={`${SCOPE}.scroll`}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {FR.balances.title}
        </Text>
        {props.groups.length > 0 && (
          <GroupPicker groups={props.groups} onSelect={props.onSelectGroup} scope={SCOPE} />
        )}
        <ScreenStateView
          renderLoading={renderLoading}
          renderReady={renderReady}
          scope={SCOPE}
          state={props.state}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
