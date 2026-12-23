import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { InvitationCard } from './components/InvitationCard';
import { MemberList } from './components/MemberList';
import { getStyles } from './styles';
import type { GroupContent, GroupViewModel } from './types';
import { Button, ButtonVariant } from '../../../../components/Button';
import { GroupPicker } from '../../../../components/GroupPicker';
import { ScreenStateView } from '../../../../components/ScreenStateView';
import { Skeleton } from '../../../../components/Skeleton';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';

const SCOPE = 'group';

// About as tall as the invitation card, then as a short list of members.
const SKELETONS = [
  { id: 'invitation', height: 180 },
  { id: 'members', height: 224 },
];

type GroupViewProps = GroupViewModel & {
  onSelectGroup: (groupId: string) => void;
  /** Opens the way to join or create another group. */
  onOpenOtherGroup: () => void;
  /** Asks to replace a code that still works, which needs a confirmation. */
  onReplace: () => void;
};

/**
 * Pure view of a group: the code to invite colleagues, its members, the way to another group, and
 * signing out.
 */
export const GroupView = (props: GroupViewProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderLoading = () => (
    <View style={styles.groupContainer}>
      {SKELETONS.map((skeleton) => (
        <Skeleton
          height={skeleton.height}
          key={skeleton.id}
          testID={`${SCOPE}.${skeleton.id}_skeleton`}
          width="100%"
        />
      ))}
    </View>
  );

  const renderReady = (content: GroupContent) => (
    <View style={styles.groupContainer}>
      <InvitationCard
        canRenew={content.isAdmin}
        invitation={content.invitation}
        isRenewing={props.isRenewing}
        onRenew={props.onRenew}
        onReplace={props.onReplace}
        onShare={props.onShare}
        scope={SCOPE}
      />
      <MemberList members={content.members} scope={SCOPE} />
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
        {props.groups.length > 0 && (
          <GroupPicker groups={props.groups} onSelect={props.onSelectGroup} scope={SCOPE} />
        )}
        <View style={styles.headerContainer}>
          <Text accessibilityRole="header" style={styles.title} testID={`${SCOPE}.title`}>
            {props.title}
          </Text>
          {props.subtitle !== null && (
            <Text style={styles.subtitle} testID={`${SCOPE}.subtitle`}>
              {props.subtitle}
            </Text>
          )}
        </View>
        {props.actionError !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={styles.actionErrorBanner}
            testID={`${SCOPE}.action_error_banner`}
          >
            <Text style={styles.actionErrorText}>{props.actionError}</Text>
          </View>
        )}
        <ScreenStateView
          renderLoading={renderLoading}
          renderReady={renderReady}
          scope={SCOPE}
          state={props.state}
        />
        <Button
          label={FR.group.otherGroup}
          onPress={props.onOpenOtherGroup}
          testID={`${SCOPE}.other_group_button`}
          variant={ButtonVariant.OUTLINE}
        />
        <Button
          isLoading={props.isSigningOut}
          label={FR.account.signOut}
          onPress={props.onSignOut}
          testID={`${SCOPE}.sign_out_button`}
          variant={ButtonVariant.TEXT}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
