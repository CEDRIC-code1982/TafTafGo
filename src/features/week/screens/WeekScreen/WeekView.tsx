import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { DayRow } from './components/DayRow';
import { getStyles } from './styles';
import type { DayRowItem, WeekViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { WeekPicker } from '../../../../components/WeekPicker';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import type { LocalDate } from '@taftafgo/domain/types';

const SCOPE = 'week';
const ROW_SKELETON_HEIGHT = 76;
const SKELETON_IDS = ['first', 'second', 'third', 'fourth', 'fifth'];

interface WeekViewProps extends WeekViewModel {
  onOpenDay: (date: LocalDate) => void;
  onPropose: (date: LocalDate) => void;
  onOpenTypicalWeek: () => void;
}

/** Pure view of « Ma semaine »: the five days of a week, and the way to the typical week. */
export const WeekView = (props: WeekViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderDays = (days: DayRowItem[]) => (
    <View style={styles.daysContainer} testID={`${SCOPE}.list`}>
      {days.map((day) => (
        <DayRow
          day={day}
          key={day.date}
          onOpen={props.onOpenDay}
          onPropose={props.onPropose}
          scope={SCOPE}
        />
      ))}
    </View>
  );

  const renderSkeletons = () => (
    <View style={styles.daysContainer}>
      {SKELETON_IDS.map((id) => (
        <Skeleton
          height={ROW_SKELETON_HEIGHT}
          key={id}
          testID={`${SCOPE}.skeleton_${id}`}
          width="100%"
        />
      ))}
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
        <View style={styles.headerContainer}>
          {props.rangeLabel !== null && (
            <Text style={styles.rangeLabel} testID={`${SCOPE}.range`}>
              {props.rangeLabel}
            </Text>
          )}
          <Text accessibilityRole="header" style={styles.title}>
            {FR.week.title}
          </Text>
          <Text style={styles.subtitle}>{FR.week.subtitle}</Text>
        </View>
        <WeekPicker onSelect={props.onSelectWeek} scope={SCOPE} weeks={props.weeks} />
        <ScreenStateView
          renderLoading={renderSkeletons}
          renderReady={renderDays}
          scope={SCOPE}
          state={props.state}
        />
        <Button
          label={props.typicalWeekLabel}
          onPress={props.onOpenTypicalWeek}
          testID={`${SCOPE}.typical_week_button`}
          variant={ButtonVariant.OUTLINE}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
