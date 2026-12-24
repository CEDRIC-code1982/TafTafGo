import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { DayPicker } from './components/DayPicker';
import { SeatStepper } from './components/SeatStepper';
import { SplitPreviewCard } from './components/SplitPreviewCard';
import { getStyles } from './styles';
import type { ProposeTripViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { GroupPicker } from '../../../../components/GroupPicker';
import { WeekPicker } from '../../../../components/WeekPicker';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { FormHeader } from '../../components/FormHeader';

const SCOPE = 'propose_trip';
const KEYBOARD_BEHAVIOR = Platform.OS === 'ios' ? 'padding' : undefined;

interface ProposeTripViewProps extends ProposeTripViewModel {
  onClose: () => void;
}

/**
 * Pure view of « Je conduis »: the trip the driver offers, and what a full car would cost each.
 * On a day they already drive, the same form changes or cancels that trip.
 */
export const ProposeTripView = (props: ProposeTripViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const isBusy = props.isSubmitting || props.isCancelling;
  const title = props.isEditing ? FR.editTrip.title : FR.proposeTrip.title;
  const submitLabel = props.isEditing ? FR.editTrip.submit : FR.proposeTrip.submit;
  const priceHelp = props.isPriceLocked ? FR.editTrip.priceLocked : FR.proposeTrip.priceHelp;

  return (
    <KeyboardAvoidingView
      behavior={KEYBOARD_BEHAVIOR}
      style={styles.mainContainer}
      testID={`${SCOPE}.screen`}
    >
      <ScrollView
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <FormHeader onClose={props.onClose} scope={SCOPE} title={title} />
        {props.weeks.length > 0 && (
          <WeekPicker
            isDisabled={isBusy}
            onSelect={props.onSelectWeek}
            scope={SCOPE}
            weeks={props.weeks}
          />
        )}
        <DayPicker
          days={props.days}
          isDisabled={isBusy}
          onSelect={props.onSelectDay}
          scope={SCOPE}
        />
        {props.groups.length > 0 && (
          <GroupPicker
            groups={props.groups}
            isDisabled={isBusy || props.isEditing}
            legend={FR.proposeTrip.group}
            onSelect={props.onSelectGroup}
            scope={SCOPE}
          />
        )}
        {props.isEditing && (
          <Text style={styles.note} testID={`${SCOPE}.fixed_day_note`}>
            {FR.editTrip.fixedDay}
          </Text>
        )}
        <View style={styles.timesContainer}>
          <View style={styles.timeContainer}>
            <Field
              error={props.departureTimeError}
              isDisabled={isBusy}
              keyboardType="numbers-and-punctuation"
              label={FR.proposeTrip.departure}
              maxLength={5}
              onChangeText={props.onChangeDepartureTime}
              testID={`${SCOPE}.departure_time`}
              value={props.departureTime}
            />
          </View>
          <View style={styles.timeContainer}>
            <Field
              error={props.returnTimeError}
              isDisabled={isBusy}
              keyboardType="numbers-and-punctuation"
              label={FR.proposeTrip.comeBack}
              maxLength={5}
              onChangeText={props.onChangeReturnTime}
              testID={`${SCOPE}.return_time`}
              value={props.returnTime}
            />
          </View>
        </View>
        {props.timesNotice !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.noticeBanner}
            testID={`${SCOPE}.times_notice_banner`}
          >
            <Text style={styles.noticeText}>{props.timesNotice}</Text>
          </View>
        )}
        <SeatStepper
          isDisabled={isBusy}
          isFewerDisabled={props.isFewerSeatsDisabled}
          isMoreDisabled={props.isMoreSeatsDisabled}
          onFewer={props.onFewerSeats}
          onMore={props.onMoreSeats}
          scope={SCOPE}
          seats={props.seats}
        />
        <Field
          error={props.priceError}
          help={priceHelp}
          isDisabled={isBusy || props.isPriceLocked}
          keyboardType="decimal-pad"
          label={FR.proposeTrip.price}
          onChangeText={props.onChangePrice}
          onSubmitEditing={props.onSubmit}
          testID={`${SCOPE}.price`}
          value={props.price}
        />
        {props.preview !== undefined && (
          <SplitPreviewCard preview={props.preview} testID={`${SCOPE}.preview`} />
        )}
        {props.submitError !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.errorBanner}
            testID={`${SCOPE}.error_banner`}
          >
            <Text style={styles.errorText}>{props.submitError}</Text>
          </View>
        )}
        <Button
          isDisabled={props.isSubmitDisabled || props.isCancelling}
          isLoading={props.isSubmitting}
          label={submitLabel}
          onPress={props.onSubmit}
          testID={`${SCOPE}.submit_button`}
        />
        {props.isEditing && (
          <Button
            isDisabled={props.isSubmitting}
            isLoading={props.isCancelling}
            label={FR.editTrip.cancel}
            onPress={props.onCancelTrip}
            testID={`${SCOPE}.cancel_trip_button`}
            variant={ButtonVariant.DANGER}
          />
        )}
      </ScrollView>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
};
