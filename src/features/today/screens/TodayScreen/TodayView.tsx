import { StatusBar } from 'expo-status-bar';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { TodayContent, TodayViewModel, TripSection } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { LaunchReveal } from '../../../../components/LaunchReveal';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { TripCard } from '../../components/TripCard';

const SCOPE = 'today';

// Two placeholder cards, about as tall as a loaded trip card.
const SKELETON_IDS = ['first', 'second'];
const CARD_SKELETON_HEIGHT = 160;

type TodayViewProps = TodayViewModel & {
  /** Opens the form to offer a trip. */
  onPropose: () => void;
  /** Hides the confirmation of what the user just did with their trip. */
  onDismissConfirmation: () => void;
};

interface TodaySectionProps {
  section: TripSection;
  pendingTripId: string | null;
  onJoin: (tripId: string) => void;
  onLeave: (tripId: string) => void;
  onEdit: (tripId: string) => void;
}

/** The cars of one group, under its name when the day spans several groups. */
const TodaySection = (props: TodaySectionProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.sectionContainer}>
      {props.section.title !== null && (
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {props.section.title}
        </Text>
      )}
      {props.section.trips.map((item) => (
        <TripCard
          isPending={props.pendingTripId === item.id}
          item={item}
          key={item.id}
          onEdit={() => props.onEdit(item.id)}
          onJoin={() => props.onJoin(item.id)}
          onLeave={() => props.onLeave(item.id)}
          scope={SCOPE}
        />
      ))}
    </View>
  );
};

/** Pure view of the day: who drives today, the free seats, and the button to get in or out. */
export const TodayView = (props: TodayViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderLoading = () => (
    <View style={styles.listContainer}>
      {SKELETON_IDS.map((id) => (
        <Skeleton
          height={CARD_SKELETON_HEIGHT}
          key={id}
          testID={`${SCOPE}.trip_skeleton_${id}`}
          width="100%"
        />
      ))}
    </View>
  );

  // Only one of the empty and ready states is mounted, so the button keeps one testID.
  const renderDriveButton = () => (
    <Button
      label={FR.today.drive}
      onPress={props.onPropose}
      testID={`${SCOPE}.drive_button`}
      variant={ButtonVariant.TONAL}
    />
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer} testID={`${SCOPE}.empty`}>
      <Text style={styles.emptyTitle}>{FR.today.emptyTitle}</Text>
      <Text style={styles.emptyText}>{FR.today.emptyText}</Text>
      {renderDriveButton()}
    </View>
  );

  const renderReady = (content: TodayContent) => (
    <View style={styles.listContainer} testID={`${SCOPE}.list`}>
      <Text style={styles.subtitle} testID={`${SCOPE}.subtitle`}>
        {content.subtitle}
      </Text>
      {content.sections.map((section) => (
        <TodaySection
          key={section.id}
          onEdit={props.onEdit}
          onJoin={props.onJoin}
          onLeave={props.onLeave}
          pendingTripId={props.pendingTripId}
          section={section}
        />
      ))}
      {renderDriveButton()}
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
        <LaunchReveal order={0} style={styles.headerContainer}>
          {props.dayLabel !== null && (
            <Text style={styles.dayLabel} testID={`${SCOPE}.day_label`}>
              {props.dayLabel}
            </Text>
          )}
          <Text accessibilityRole="header" style={styles.title}>
            {FR.today.title}
          </Text>
        </LaunchReveal>
        {props.confirmation !== null && (
          <Pressable
            accessibilityLiveRegion="polite"
            accessibilityRole="button"
            onPress={props.onDismissConfirmation}
            style={styles.confirmationBanner}
            testID={`${SCOPE}.confirmation_banner_button`}
          >
            <Text style={styles.confirmationText}>{props.confirmation}</Text>
          </Pressable>
        )}
        {props.actionError !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.actionErrorBanner}
            testID={`${SCOPE}.action_error_banner`}
          >
            <Text style={styles.actionErrorText}>{props.actionError}</Text>
          </View>
        )}
        <LaunchReveal order={1}>
          <ScreenStateView
            renderEmpty={renderEmpty}
            renderLoading={renderLoading}
            renderReady={renderReady}
            scope={SCOPE}
            state={props.state}
          />
        </LaunchReveal>
        <LaunchReveal order={2}>
          <Button
            isLoading={props.isSigningOut}
            label={FR.account.signOut}
            onPress={props.onSignOut}
            testID={`${SCOPE}.sign_out_button`}
            variant={ButtonVariant.TEXT}
          />
        </LaunchReveal>
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
