import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { MonthSummaryCard } from './components/MonthSummaryCard';
import { MonthTripRow } from './components/MonthTripRow';
import { getStyles } from './styles';
import type { MonthTripsContent, MonthTripsViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';

const SCOPE = 'month_trips';
const SKELETONS = [
  { id: 'summary', height: 132 },
  { id: 'trips', height: 240 },
];

type MonthTripsViewProps = MonthTripsViewModel & {
  onClose: () => void;
  onCreateStatement: () => void;
};

/**
 * Where the balance of a month comes from: its totals, then each of my validated trips. Once the
 * month is closed, it also leads to its statement.
 */
export const MonthTripsView = (props: MonthTripsViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderLoading = () => (
    <View style={styles.monthContainer}>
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

  const renderEmpty = () => (
    <Text style={styles.empty} testID={`${SCOPE}.empty`}>
      {FR.monthTrips.empty}
    </Text>
  );

  const renderReady = (content: MonthTripsContent) => (
    <View style={styles.monthContainer}>
      <MonthSummaryCard scope={SCOPE} summary={content.summary} />
      <View style={styles.listContainer} testID={`${SCOPE}.list`}>
        {content.trips.map((trip, i) => (
          <MonthTripRow isFirst={i === 0} key={trip.id} scope={SCOPE} trip={trip} />
        ))}
      </View>
      {content.hasDriven && (
        <Text style={styles.note} testID={`${SCOPE}.driver_note`}>
          {FR.monthTrips.driverNote}
        </Text>
      )}
      {props.canCreateStatement && (
        <Button
          label={FR.statement.open}
          onPress={props.onCreateStatement}
          testID={`${SCOPE}.create_statement_button`}
          variant={ButtonVariant.OUTLINE}
        />
      )}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={props.title} />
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
