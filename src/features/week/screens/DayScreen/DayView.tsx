import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { DayContent, DayViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader, TodaySection } from '../../../today';
import { StatusPicker } from '../../components/StatusPicker';

const SCOPE = 'day';
const DAY_SKELETON_HEIGHT = 220;

interface DayViewProps extends DayViewModel {
  onClose: () => void;
  onEdit: (tripId: string) => void;
  onPropose: () => void;
}

/** Pure view of a day: the three choices while no trip settles it, then the cars of that day. */
export const DayView = (props: DayViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderChoice = (content: DayContent) => {
    if (content.lockedNote !== null) {
      return (
        <Text style={styles.note} testID={`${SCOPE}.locked_note`}>
          {content.lockedNote}
        </Text>
      );
    }

    return (
      <StatusPicker
        accessibilityLabel={props.dayLabel}
        isDisabled={props.isSavingStatus || props.pendingTripId !== null}
        onSelect={props.onSelectStatus}
        scope={SCOPE}
        selectedStatus={content.selectedStatus}
      />
    );
  };

  const renderDay = (content: DayContent) => (
    <View style={styles.dayContainer}>
      <View style={styles.partContainer}>
        <Text accessibilityRole="header" style={styles.partTitle}>
          {FR.day.choice}
        </Text>
        {renderChoice(content)}
      </View>
      <View style={styles.partContainer}>
        <Text accessibilityRole="header" style={styles.partTitle}>
          {FR.day.cars}
        </Text>
        {content.sections.length === 0 && (
          <Text style={styles.note} testID={`${SCOPE}.empty`}>
            {FR.day.nobodyDrives}
          </Text>
        )}
        {content.sections.map((section) => (
          <TodaySection
            key={section.id}
            onEdit={props.onEdit}
            onJoin={props.onJoin}
            onLeave={props.onLeave}
            onValidate={props.onValidate}
            pendingTripId={props.pendingTripId}
            scope={SCOPE}
            section={section}
          />
        ))}
      </View>
      {content.canPropose && (
        <Button
          label={FR.day.propose}
          onPress={props.onPropose}
          testID={`${SCOPE}.propose_button`}
          variant={ButtonVariant.ACCENT}
        />
      )}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader onClose={props.onClose} scope={SCOPE} title={props.dayLabel} />
        {props.actionError !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.errorBanner}
            testID={`${SCOPE}.action_error_banner`}
          >
            <Text style={styles.errorText}>{props.actionError}</Text>
          </View>
        )}
        <ScreenStateView
          renderLoading={() => (
            <Skeleton height={DAY_SKELETON_HEIGHT} testID={`${SCOPE}.skeleton`} width="100%" />
          )}
          renderReady={renderDay}
          scope={SCOPE}
          state={props.state}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
