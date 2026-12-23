import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { DayPicker } from './components/DayPicker';
import { GroupPicker } from './components/GroupPicker';
import { SeatStepper } from './components/SeatStepper';
import { SplitPreviewCard } from './components/SplitPreviewCard';
import { getStyles } from './styles';
import type { ProposeTripViewModel } from './types';
import { Button } from '../../../../components/Button';
import { Field } from '../../../../components/Field';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'propose_trip';
const CLOSE_ICON_SIZE = 20;
const KEYBOARD_BEHAVIOR = Platform.OS === 'ios' ? 'padding' : undefined;

interface ProposeTripViewProps extends ProposeTripViewModel {
  onClose: () => void;
}

/** Pure view of « Je conduis »: the trip the driver offers, and what a full car would cost each. */
export const ProposeTripView = (props: ProposeTripViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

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
        <View style={styles.headerContainer}>
          <Text accessibilityRole="header" style={styles.title}>
            {FR.proposeTrip.title}
          </Text>
          <Pressable
            accessibilityLabel={FR.proposeTrip.close}
            accessibilityRole="button"
            onPress={props.onClose}
            style={styles.closeButton}
            testID={`${SCOPE}.close_button`}
          >
            <Svg fill="none" height={CLOSE_ICON_SIZE} viewBox="0 0 24 24" width={CLOSE_ICON_SIZE}>
              <Path
                d="M6 6l12 12M18 6L6 18"
                stroke={theme.color.ink}
                strokeLinecap="round"
                strokeWidth={2}
              />
            </Svg>
          </Pressable>
        </View>
        <DayPicker
          days={props.days}
          isDisabled={props.isSubmitting}
          onSelect={props.onSelectDay}
          scope={SCOPE}
        />
        {props.groups.length > 0 && (
          <GroupPicker
            groups={props.groups}
            isDisabled={props.isSubmitting}
            onSelect={props.onSelectGroup}
            scope={SCOPE}
          />
        )}
        <View style={styles.timesContainer}>
          <View style={styles.timeContainer}>
            <Field
              error={props.departureTimeError}
              isDisabled={props.isSubmitting}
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
              isDisabled={props.isSubmitting}
              keyboardType="numbers-and-punctuation"
              label={FR.proposeTrip.comeBack}
              maxLength={5}
              onChangeText={props.onChangeReturnTime}
              testID={`${SCOPE}.return_time`}
              value={props.returnTime}
            />
          </View>
        </View>
        <SeatStepper
          isDisabled={props.isSubmitting}
          isFewerDisabled={props.isFewerSeatsDisabled}
          isMoreDisabled={props.isMoreSeatsDisabled}
          onFewer={props.onFewerSeats}
          onMore={props.onMoreSeats}
          scope={SCOPE}
          seats={props.seats}
        />
        <Field
          error={props.priceError}
          help={FR.proposeTrip.priceHelp}
          isDisabled={props.isSubmitting}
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
          isDisabled={props.isSubmitDisabled}
          isLoading={props.isSubmitting}
          label={FR.proposeTrip.submit}
          onPress={props.onSubmit}
          testID={`${SCOPE}.submit_button`}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </KeyboardAvoidingView>
  );
};
