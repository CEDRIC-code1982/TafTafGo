import { StatusBar } from 'expo-status-bar';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { InvitationCard } from './components/InvitationCard';
import { LeaveSection } from './components/LeaveSection';
import { MemberList } from './components/MemberList';
import { getStyles } from './styles';
import type { GroupContent, GroupMemberItem, GroupViewModel, LeaveRequest } from './types';
import { ActionErrorBanner } from '../../../../components/ActionErrorBanner';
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
  /** Opens « Mon compte », to sign out or delete the account. */
  onOpenAccount: () => void;
  /** Asks to replace a code that still works, which needs a confirmation. */
  onReplace: () => void;
  /** Asks to leave the group, which needs a confirmation. */
  onAskLeave: (request: LeaveRequest) => void;
  /** Asks to remove a member, which needs a confirmation. */
  onAskRemove: (member: GroupMemberItem) => void;
};

/**
 * Pure view of a group: the code to invite colleagues, its members, leaving it, the way to another
 * group, reporting a problem next to the names it may be about, and the way to « Mon compte ».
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
      <MemberList
        error={props.memberError}
        members={content.members}
        onAskRemove={props.onAskRemove}
        removingMemberId={props.removingMemberId}
        scope={SCOPE}
      />
      <LeaveSection
        error={props.leaveError}
        isChoosing={props.isChoosingSuccessor}
        isLeaving={props.isLeaving}
        leaveRequest={content.leaveRequest}
        onAskLeave={props.onAskLeave}
        onCancel={props.onCancelLeave}
        onChoose={props.onChooseSuccessor}
        scope={SCOPE}
        successors={content.successors}
      />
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
          <ActionErrorBanner message={props.actionError} testID={`${SCOPE}.action_error_banner`} />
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
        {props.reportError !== null && (
          <ActionErrorBanner message={props.reportError} testID={`${SCOPE}.report_error_banner`} />
        )}
        <Button
          label={FR.report.open}
          onPress={props.onReport}
          testID={`${SCOPE}.report_button`}
          variant={ButtonVariant.TEXT}
        />
        <Button
          label={FR.account.open}
          onPress={props.onOpenAccount}
          testID={`${SCOPE}.my_account_button`}
          variant={ButtonVariant.TEXT}
        />
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
};
