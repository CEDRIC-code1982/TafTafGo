import type { GroupPreviewContent } from './types';
import { FR } from '../../../../locales';
import {
  DomainErrorCode,
  GroupErrorCode,
  INVITATION_CODE_LENGTH,
  type GroupError,
  type GroupPreview,
} from '@taftafgo/domain/types';

const NOT_CODE_CHARACTERS = /[^A-Z0-9]/g;
const SECONDS_PER_MINUTE = 60;

/** The characters of a code as typed or pasted: capitals and digits, dash and spaces dropped. */
export const toCodeCharacters = (text: string): string =>
  text.toUpperCase().replace(NOT_CODE_CHARACTERS, '').slice(0, INVITATION_CODE_LENGTH);

/** First letter of a first name, accents and emoji kept whole. */
const toInitial = (firstName: string): string => (Array.from(firstName)[0] ?? '').toUpperCase();

/** The card of the group a valid code leads to. */
export const toPreviewContent = (preview: GroupPreview): GroupPreviewContent => ({
  name: preview.name,
  initials: preview.firstNames.map(toInitial),
  membersLabel: FR.joinGroup.members(
    preview.firstNames,
    Math.max(preview.memberCount - preview.firstNames.length, 0),
  ),
});

/** The message for any reason a code could not be checked or joined. */
export const toGroupErrorMessage = (error: GroupError | null): string | undefined => {
  if (error === null) {
    return undefined;
  }
  if (error.code === GroupErrorCode.INVALID_CODE) {
    return FR.joinGroup.invalidCode;
  }
  if (error.code === GroupErrorCode.TOO_MANY_ATTEMPTS) {
    const seconds = error.retryAfterSeconds ?? SECONDS_PER_MINUTE;

    return FR.joinGroup.tooManyAttempts(Math.max(Math.ceil(seconds / SECONDS_PER_MINUTE), 1));
  }
  if (error.code === GroupErrorCode.ALREADY_MEMBER) {
    return FR.joinGroup.alreadyMember;
  }
  if (error.code === DomainErrorCode.GROUP_FULL) {
    return FR.joinGroup.groupFull;
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return FR.joinGroup.offline;
  }

  return FR.joinGroup.unexpected;
};
