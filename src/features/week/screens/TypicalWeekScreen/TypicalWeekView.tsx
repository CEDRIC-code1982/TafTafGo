import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { TypicalDayItem, TypicalWeekViewModel } from './types';
import { Button } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../../today';
import { StatusPicker } from '../../components/StatusPicker';

const SCOPE = 'typical_week';
const WEEK_SKELETON_HEIGHT = 480;

interface TypicalWeekViewProps extends TypicalWeekViewModel {
  onClose: () => void;
}

/** Pure view of « Ma semaine type »: one choice per working day, saved together. */
export const TypicalWeekView = (props: TypicalWeekViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderDays = (days: TypicalDayItem[]) => (
    <View style={styles.daysContainer}>
      {days.map((day) => (
        <View key={day.weekday} style={styles.dayContainer}>
          <Text style={styles.dayLabel}>{day.label}</Text>
          <StatusPicker
            accessibilityLabel={day.label}
            isDisabled={props.isSubmitting}
            onSelect={(status) => props.onSelectStatus(day.weekday, status)}
            scope={`${SCOPE}.day_${day.weekday}`}
            selectedStatus={day.selectedStatus}
          />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={FR.typicalWeek.title} />
        <Text style={styles.subtitle}>{FR.typicalWeek.subtitle}</Text>
        <ScreenStateView
          renderLoading={() => (
            <Skeleton height={WEEK_SKELETON_HEIGHT} testID={`${SCOPE}.skeleton`} width="100%" />
          )}
          renderReady={renderDays}
          scope={SCOPE}
          state={props.state}
        />
        {props.submitError !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.errorBanner}
            testID={`${SCOPE}.submit_error_banner`}
          >
            <Text style={styles.errorText}>{props.submitError}</Text>
          </View>
        )}
        <Button
          isDisabled={props.isSubmitDisabled}
          isLoading={props.isSubmitting}
          label={FR.typicalWeek.submit}
          onPress={props.onSubmit}
          testID={`${SCOPE}.submit_button`}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
