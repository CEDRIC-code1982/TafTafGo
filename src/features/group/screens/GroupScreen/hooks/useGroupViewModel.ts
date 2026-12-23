import { useState } from 'react';
import { Share } from 'react-native';

import { useCurrentTime } from '../../../../../hooks';
import { formatInvitationCode, FR } from '../../../../../locales';
import {
  mapScreenState,
  toScreenState,
  useGroupDetails,
  useMyGroups,
  useRegenerateInvitation,
  useSignOut,
} from '../../../../../state';
import { ScreenStatus, type ScreenState } from '../../../../../types/screenState';
import { toGroupContent, toRenewErrorMessage } from '../helper';
import type { GroupContent, GroupViewModel } from '../types';
import type { GroupError } from '@taftafgo/domain/types';

/**
 * Logic of the screen of a group: its members, the code to invite colleagues, which its admin can
 * replace, and signing out. Someone in several groups picks the one to show.
 */
export const useGroupViewModel = (): GroupViewModel => {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const currentTime = useCurrentTime();
  const myGroups = useMyGroups();
  // The first group stands in for one the user has just left.
  const groups = myGroups.data ?? [];
  const group = groups.find((g) => g.id === selectedGroupId) ?? groups[0];
  const details = useGroupDetails(group?.id);
  const regenerate = useRegenerateInvitation();
  const signOut = useSignOut();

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

  // The last code asked for belongs to one group: nothing of it shows on another.
  const isRenewOfGroup = group !== undefined && regenerate.variables === group.id;
  const actionError =
    isRenewOfGroup && regenerate.error !== null ? toRenewErrorMessage(regenerate.error) : null;
  const memberCount = details.data?.members.length ?? group?.memberCount;

  const handleRefresh = () => {
    const refetches =
      group === undefined ? [myGroups.refetch()] : [myGroups.refetch(), details.refetch()];
    // A code being created keeps its spinner: only an old message goes away.
    if (regenerate.isError) {
      regenerate.reset();
    }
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
    isRenewing: isRenewOfGroup && regenerate.isPending,
    isRefreshing,
    isSigningOut: signOut.isPending,
    onRefresh: handleRefresh,
    onSelectGroup: setSelectedGroupId,
    onShare: handleShare,
    onRenew: handleRenew,
    onSignOut: () => signOut.mutate(),
  };
};
