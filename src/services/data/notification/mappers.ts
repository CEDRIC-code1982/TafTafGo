import { err, ok, Result } from 'neverthrow';

import { notificationRecordSchema, tapDataSchema, type TapDataDto } from './apiSchemas';
import { NotificationPermission } from '../../infra/notifications';
import {
  DomainErrorCode,
  NotificationScreen,
  NotificationStatus,
  toGroupId,
  toLocalDate,
  type DomainError,
  type NotificationPortError,
  type NotificationRecord,
  type NotificationTarget,
} from '@taftafgo/domain/types';

const toTarget = (dto: TapDataDto): Result<NotificationTarget, DomainError> => {
  const groupId = toGroupId(dto.groupId);
  if (dto.screen === 'BALANCES') {
    return groupId.map((id) => ({ screen: NotificationScreen.BALANCES, groupId: id }));
  }

  return Result.combine([groupId, toLocalDate(dto.date)]).map(([id, date]) => ({
    screen: NotificationScreen.DAY,
    groupId: id,
    date,
  }));
};

/**
 * Where a tap leads, or null when the data is not what the server writes: anyone who gets hold
 * of the address of the phone can send it a notification, and a later version of the server may
 * lead to screens this app does not have.
 */
export const toNotificationTarget = (data: unknown): NotificationTarget | null => {
  const parsed = tapDataSchema.safeParse(data);
  if (!parsed.success) {
    return null;
  }

  return toTarget(parsed.data).unwrapOr(null);
};

const STATUSES: Record<NotificationPermission, NotificationStatus> = {
  [NotificationPermission.GRANTED]: NotificationStatus.ENABLED,
  [NotificationPermission.ASKABLE]: NotificationStatus.ASKABLE,
  [NotificationPermission.BLOCKED]: NotificationStatus.BLOCKED,
};

export const toNotificationStatus = (permission: NotificationPermission): NotificationStatus =>
  STATUSES[permission];

const parseJson = Result.fromThrowable(
  (text: string): unknown => JSON.parse(text),
  (): NotificationPortError => ({ code: DomainErrorCode.UNEXPECTED }),
);

/** The record written on the device, or an error when it cannot be understood. */
export const toNotificationRecord = (
  text: string,
): Result<NotificationRecord, NotificationPortError> =>
  parseJson(text).andThen((json) => {
    const parsed = notificationRecordSchema.safeParse(json);
    if (!parsed.success) {
      return err({ code: DomainErrorCode.UNEXPECTED });
    }

    return ok(parsed.data);
  });
