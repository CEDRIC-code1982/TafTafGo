import { useState } from 'react';
import { Share } from 'react-native';

import { useCurrentTime, useProblemReport } from '../../../../../hooks';
import { formatInvitationCode, FR } from '../../../../../locales';
import {
  mapScreenState,
  toScreenState,
  useGroupDetails,
  useLeaveGroup,
  useMyGroups,
  useRegenerateInvitation,
  useRemoveMember,
} from '../../../../../state';
import { ScreenStatus, type ScreenState } from '../../../../../types/screenState';
import {
  toGroupContent,
  toLeaveErrorMessage,
  toRemoveErrorMessage,
  toRenewErrorMessage,
} from '../helper';
import type { GroupContent, GroupViewModel } from '../types';
import type { GroupError, GroupId, MemberId } from '@taftafgo/domain/types';

/**
 * Logic of the screen of a group: its members, whom its admin can remove, the code to invite
 * colleagues, which its admin can replace, leaving the group and reporting a problem.
 * `selectedGroupId` is the group to show for someone in several.
 */
export const useGroupViewModel = (selectedGroupId?: string): GroupViewModel => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  // The group whose next admin is being chosen: the choice does not follow to another group.
  const [choosingGroupId, setChoosingGroupId] = useState<GroupId | null>(null);
  const currentTime = useCurrentTime();
  const myGroups = useMyGroups();
  // The first group stands in for no choice yet, or for a group the user has just left.
  const groups = myGroups.data ?? [];
  const group = groups.find((g) => g.id === selectedGroupId) ?? groups[0];
  const details = useGroupDetails(group?.id);
  const regenerate = useRegenerateInvitation();
  const leave = useLeaveGroup();
  const remove = useRemoveMember();
  const problemReport = useProblemReport();

  // Until the groups are known, there is no group to load: their own state shows instead.
  const getState = (): ScreenState<GroupContent, GroupError> => {
    const groupsState = toScreenState(myGroups, () => false);
    if (myGroups.data === undefined && groupsState.status === ScreenStatus.ERROR) {
      return { ...groupsState, cache: null };
    }

    return mapScreenState(
      toScreenState(details, () => false),
      (data) => toGroupContent(data, currentTime),
    );
  };

  // The last action of each kind belongs to one group: nothing of it shows on another.
  const isRenewOfGroup = group !== undefined && regenerate.variables === group.id;
  const isLeaveOfGroup = group !== undefined && leave.variables?.groupId === group.id;
  const isRemovalOfGroup = group !== undefined && remove.variables?.groupId === group.id;
  const actionError =
    isRenewOfGroup && regenerate.error !== null ? toRenewErrorMessage(regenerate.error) : null;
  const leaveError =
    isLeaveOfGroup && leave.error !== null ? toLeaveErrorMessage(leave.error) : null;
  const memberError =
    isRemovalOfGroup && remove.error !== null ? toRemoveErrorMessage(remove.error) : null;
  const removingMemberId = isRemovalOfGroup && remove.isPending ? remove.variables.memberId : null;
  const memberCount = details.data?.members.length ?? group?.memberCount;

  const handleRefresh = () => {
    const refetches =
      group === undefined ? [myGroups.refetch()] : [myGroups.refetch(), details.refetch()];
    // An action in progress keeps its spinner: only an old message goes away.
    for (const mutation of [regenerate, leave, remove]) {
      if (mutation.isError) {
        mutation.reset();
      }
    }
    problemReport.onDismiss();
    setIsRefreshing(true);
    Promise.all(refetches)
      .finally(() => setIsRefreshing(false))
      .catch(() => undefined);
  };

  const handleShare = () => {
    const invitation = details.data?.invitation ?? null;
    if (details.data === undefined || invitation === null) {
      return;
    }
    const message = FR.invitation.shareMessage(
      details.data.name,
      formatInvitationCode(invitation.code),
    );
    // Closing the share sheet, or a phone with nothing to share to, leaves the screen as it is.
    Share.share({ message }).catch(() => undefined);
  };

  const handleRenew = () => {
    if (group !== undefined) {
      regenerate.mutate(group.id);
    }
  };

  const handleChooseSuccessor = () => {
    if (group === undefined) {
      return;
    }
    if (leave.isError) {
      leave.reset();
    }
    setChoosingGroupId(group.id);
  };

  const handleLeave = (successorId: MemberId | null) => {
    if (group !== undefined) {
      setChoosingGroupId(null);
      leave.mutate({ groupId: group.id, successorId });
    }
  };

  const handleRemoveMember = (memberId: MemberId) => {
    if (group !== undefined) {
      remove.mutate({ groupId: group.id, memberId });
    }
  };

  const groupOptions = groups.map((g) => ({
    id: g.id,
    name: g.name,
    isSelected: g.id === group?.id,
  }));

  return {
    title: details.data?.name ?? group?.name ?? FR.group.title,
    subtitle: memberCount === undefined ? null : FR.group.memberCount(memberCount),
    groups: groups.length > 1 ? groupOptions : [],
    state: getState(),
    actionError,
    memberError,
    leaveError,
    reportError: problemReport.error,
    isRenewing: isRenewOfGroup && regenerate.isPending,
    isChoosingSuccessor: group !== undefined && choosingGroupId === group.id,
    isLeaving: isLeaveOfGroup && leave.isPending,
    removingMemberId,
    isRefreshing,
    onRefresh: handleRefresh,
    onShare: handleShare,
    onRenew: handleRenew,
    onChooseSuccessor: handleChooseSuccessor,
    onCancelLeave: () => setChoosingGroupId(null),
    onLeave: handleLeave,
    onRemoveMember: handleRemoveMember,
    onReport: problemReport.onReport,
  };
};
