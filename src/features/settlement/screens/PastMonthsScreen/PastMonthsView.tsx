import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { PastMonthRow } from './components/PastMonthRow';
import { getStyles } from './styles';
import type { PastMonthsContent, PastMonthsViewModel } from './types';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';
import type { LocalMonth } from '@taftafgo/domain/types';

const SCOPE = 'past_months';
const SKELETON_HEIGHT = 72;
const SKELETON_IDS = ['first', 'second', 'third'];

type PastMonthsViewProps = PastMonthsViewModel & {
  onClose: () => void;
  onOpenTrips: (month: LocalMonth) => void;
};

/** The closed months of a group, to read again: they are settled from the balances. */
export const PastMonthsView = (props: PastMonthsViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  // Kept here and not in each row: the rows are mounted again when a refresh fails or recovers,
  // and the month being read must stay unfolded.
  const [expandedMonths, setExpandedMonths] = useState<readonly LocalMonth[]>([]);

  const handleToggle = (month: LocalMonth) =>
    setExpandedMonths((months) =>
      months.includes(month) ? months.filter((m) => m !== month) : [...months, month],
    );

  const renderLoading = () => (
    <View style={styles.yearContainer}>
      {SKELETON_IDS.map((id) => (
        <Skeleton
          height={SKELETON_HEIGHT}
          key={id}
          testID={`${SCOPE}.skeleton_${id}`}
          width="100%"
        />
      ))}
    </View>
  );

  const renderEmpty = () => (
    <Text style={styles.empty} testID={`${SCOPE}.empty`}>
      {FR.pastMonths.empty}
    </Text>
  );

  const renderReady = (content: PastMonthsContent) => (
    <View style={styles.listContainer} testID={`${SCOPE}.list`}>
      {content.years.map((yearItem) => (
        <View key={yearItem.year} style={styles.yearContainer}>
          <Text
            accessibilityRole="header"
            style={styles.year}
            testID={`${SCOPE}.year_${yearItem.year}`}
          >
            {yearItem.year}
          </Text>
          {yearItem.months.map((month) => (
            <PastMonthRow
              isExpanded={expandedMonths.includes(month.id)}
              key={month.id}
              month={month}
              onOpenTrips={() => props.onOpenTrips(month.id)}
              onToggle={() => handleToggle(month.id)}
              scope={SCOPE}
            />
          ))}
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader
          onClose={props.onClose}
          overline={props.groupName ?? undefined}
          scope={SCOPE}
          title={FR.pastMonths.title}
        />
        <ScreenStateView
          renderEmpty={renderEmpty}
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
