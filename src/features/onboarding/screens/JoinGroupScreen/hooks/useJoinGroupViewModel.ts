import { useState } from 'react';

import { formatInvitationCode } from '../../../../../locales';
import { useJoinGroup, usePreviewGroup, useSignOut } from '../../../../../state';
import { toCodeCharacters, toGroupErrorMessage, toPreviewContent } from '../helper';
import type { JoinGroupViewModel } from '../types';
import { INVITATION_CODE_LENGTH, type GroupId } from '@taftafgo/domain/types';

// The dash shown between the two blocks of the code takes one more character in the field.
const CODE_MAX_LENGTH = INVITATION_CODE_LENGTH + 1;

interface JoinGroupParams {
  /** Called once the group is joined and the lists that show it are up to date. */
  onJoined?: (groupId: GroupId) => void;
}

/**
 * Logic of the join screen: cleans up the code as it is typed, checks it through the state layer
 * as soon as it is complete, then joins the group it leads to. Every new character drops the
 * outcome of the previous code. The first group needs no `onJoined`: the account moves on to the
 * app by itself.
 */
export const useJoinGroupViewModel = (params: JoinGroupParams = {}): JoinGroupViewModel => {
  const preview = usePreviewGroup();
  const join = useJoinGroup();
  const signOut = useSignOut();
  const [code, setCode] = useState('');

  const handleChangeCode = (text: string) => {
    const characters = toCodeCharacters(text);
    // A character typed past the end, or the dash removed alone, leaves the code as it was.
    if (characters === code) {
      return;
    }
    setCode(characters);
    preview.reset();
    join.reset();
    if (characters.length === INVITATION_CODE_LENGTH) {
      preview.mutate(characters);
    }
  };

  return {
    code: formatInvitationCode(code),
    codeMaxLength: CODE_MAX_LENGTH,
    codeError: toGroupErrorMessage(preview.error),
    isChecking: preview.isPending,
    preview: preview.data === undefined ? null : toPreviewContent(preview.data),
    isJoining: join.isPending,
    joinError: toGroupErrorMessage(join.error),
    isSigningOut: signOut.isPending,
    onChangeCode: handleChangeCode,
    onJoin: () => join.mutate(code, { onSuccess: (groupId) => params.onJoined?.(groupId) }),
    onSignOut: () => signOut.mutate(),
  };
};
