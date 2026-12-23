import { Share } from 'react-native';

import { formatDate, formatInvitationCode, FR } from '../../../../../locales';
import { useCreatedGroup, type NewGroup } from '../../../../../state';
import type { GroupCreatedContent, GroupCreatedViewModel } from '../types';

const toContent = (group: NewGroup): GroupCreatedContent => ({
  text: FR.groupCreated.text(group.name),
  code: formatInvitationCode(group.invitation.code),
  expiryLabel: FR.groupCreated.expiry(formatDate(new Date(group.invitation.expiresAt))),
});

/**
 * Logic of the screen that follows the creation of a group: shows its invitation code, hands it
 * to the share sheet of the phone, and moves on to the app once dismissed.
 */
export const useGroupCreatedViewModel = (): GroupCreatedViewModel => {
  const created = useCreatedGroup();
  const group = created.createdGroup;

  const handleShare = () => {
    if (group === null) {
      return;
    }
    const message = FR.groupCreated.shareMessage(
      group.name,
      formatInvitationCode(group.invitation.code),
    );
    // Closing the share sheet, or a phone with nothing to share to, leaves the screen as it is.
    Share.share({ message }).catch(() => undefined);
  };

  return {
    content: group === null ? null : toContent(group),
    onShare: handleShare,
    onContinue: created.dismiss,
  };
};
