import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';

import { AttendanceCard } from './components/AttendanceCard';
import { ColleagueList } from './components/ColleagueList';
import { SplitSummaryCard } from './components/SplitSummaryCard';
import { getStyles } from './styles';
import type { ValidateTripContent, ValidateTripViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../components/FormHeader';

const SCOPE = 'validate_trip';

// About as tall as the driver and two passengers.
const CARD_SKELETON_HEIGHT = 180;

interface ValidateTripViewProps extends ValidateTripViewModel {
  onClose: () => void;
}

/**
 * Pure view of « Valider le trajet » (design/screens/ValiderTrajet.html): the driver ticks who
 * really rode, reads what each one owes, then validates or corrects the trip.
 */
export const ValidateTripView = (props: ValidateTripViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const isBusy = props.isSubmitting || props.isCancelling;
  const submitLabel = props.isCorrecting
    ? FR.validateTrip.submitCorrection
    : FR.validateTrip.submit;

  const renderLoading = () => (
    <Skeleton height={CARD_SKELETON_HEIGHT} testID={`${SCOPE}.skeleton`} width="100%" />
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer} testID={`${SCOPE}.empty`}>
      <Text style={styles.emptyTitle}>{FR.validateTrip.emptyTitle}</Text>
      <Text style={styles.emptyText}>{FR.validateTrip.emptyText}</Text>
    </View>
  );

  const renderColleagues = () => {
    if (props.colleagues === null) {
      return (
        <Button
          isDisabled={isBusy}
          label={FR.validateTrip.addColleague}
          onPress={props.onShowColleagues}
          testID={`${SCOPE}.show_colleagues_button`}
          variant={ButtonVariant.TEXT}
        />
      );
    }

    return (
      <ColleagueList
        content={props.colleagues}
        isDisabled={isBusy}
        onAdd={props.onAddColleague}
        scope={SCOPE}
      />
    );
  };

  const renderReady = (content: ValidateTripContent) => (
    <View style={styles.formContainer}>
      <View>
        <Text style={styles.note}>{FR.validateTrip.subtitle}</Text>
        <Text style={styles.note}>{FR.validateTrip.oneLegIsEnough}</Text>
      </View>
      <AttendanceCard
        attendees={content.attendees}
        driverInitial={content.driverInitial}
        isDisabled={isBusy}
        onToggle={props.onToggle}
        scope={SCOPE}
        title={content.sectionTitle}
      />
      {content.isCarFull && (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.note}
          testID={`${SCOPE}.car_full_note`}
        >
          {FR.validateTrip.carFull}
        </Text>
      )}
      {renderColleagues()}
      {content.split !== null && (
        <SplitSummaryCard split={content.split} testID={`${SCOPE}.split`} />
      )}
      {props.submitError !== null && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorBanner}
          testID={`${SCOPE}.action_error_banner`}
        >
          <Text style={styles.errorText}>{props.submitError}</Text>
        </View>
      )}
      <Button
        isDisabled={props.isCancelling}
        isLoading={props.isSubmitting}
        label={submitLabel}
        onPress={props.onSubmit}
        testID={`${SCOPE}.submit_button`}
      />
      {!props.isCorrecting && (
        <Button
          isDisabled={props.isSubmitting}
          isLoading={props.isCancelling}
          label={FR.validateTrip.notHeld}
          onPress={props.onCancelTrip}
          testID={`${SCOPE}.not_held_button`}
          variant={ButtonVariant.DANGER}
        />
      )}
    </View>
  );

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.screen`}>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <FormHeader
          onClose={props.onClose}
          overline={props.overline}
          scope={SCOPE}
          title={FR.validateTrip.title}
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
