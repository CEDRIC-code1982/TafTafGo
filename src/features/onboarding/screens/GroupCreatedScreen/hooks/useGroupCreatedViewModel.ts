import { Share } from 'react-native';

import { formatDate, formatInvitationCode, FR } from '../../../../../locales';
import type { NewGroup } from '../../../../../state';
import type { GroupCreatedContent, GroupCreatedViewModel } from '../types';

const toContent = (group: NewGroup): GroupCreatedContent => ({
  text: FR.groupCreated.text(group.name),
  code: formatInvitationCode(group.invitation.code),
  expiryLabel: FR.invitation.expiry(formatDate(new Date(group.invitation.expiresAt))),
});

/**
 * Logic of the screen that follows the creation of `group`: shows its invitation code, and hands
 * it to the share sheet of the phone.
 */
export const useGroupCreatedViewModel = (group: NewGroup | null): GroupCreatedViewModel => {
  const handleShare = () => {
    if (group === null) {
      return;
    }
    const message = FR.invitation.shareMessage(
      group.name,
      formatInvitationCode(group.invitation.code),
    );
    // Closing the share sheet, or a phone with nothing to share to, leaves the screen as it is.
    Share.share({ message }).catch(() => undefined);
  };

  return {
    content: group === null ? null : toContent(group),
    onShare: handleShare,
  };
};
