import { toNotificationRecord } from './mappers';
import type { StorageService } from '../../infra/storage';
import {
  DomainErrorCode,
  type NotificationMemory,
  type NotificationPortError,
  type NotificationRecord,
} from '@taftafgo/domain/types';

/** Key of the only value of the store. */
const RECORD_KEY = 'record';

const EMPTY_RECORD: NotificationRecord = {
  hasAsked: false,
  hasAccepted: false,
  registeredAddress: null,
  addressesToRemove: [],
  isMaybeReceiving: false,
};

const toPortError = (): NotificationPortError => ({ code: DomainErrorCode.UNEXPECTED });

export interface NotificationMemoryParams {
  /**
   * A store of its own, encrypted: the address lets anyone send a notification to the phone.
   * Not the store of the query cache, which is emptied at each sign-out, just when the address
   * to remove must be kept.
   */
  storageService: StorageService;
}

/**
 * Implements NotificationMemory over the device store. Not over the keychain, which only draws
 * a secret once: it neither replaces nor deletes one.
 */
export const createNotificationMemory = (params: NotificationMemoryParams): NotificationMemory => {
  const read: NotificationMemory['read'] = () =>
    params.storageService
      .readString(RECORD_KEY)
      .mapErr(toPortError)
      .map((text) => {
        if (text === null) {
          return EMPTY_RECORD;
        }

        // A record that cannot be understood will never be: starting over offers the
        // notifications once more, while an error would prevent the phone from registering.
        return toNotificationRecord(text).unwrapOr(EMPTY_RECORD);
      });

  // The whole record is one value: it is never left half written.
  const write: NotificationMemory['write'] = (record) =>
    params.storageService.writeString(RECORD_KEY, JSON.stringify(record)).mapErr(toPortError);

  return { read, write };
};
