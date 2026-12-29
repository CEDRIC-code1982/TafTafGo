import { NotificationStatus, type NotificationRecord, type PushAddress } from './types';

/**
 * The status for the app. A permission that the phone grants without a word (before Android 13),
 * or that was given in its settings, is not a yes to the notifications of the app: until the user
 * has tapped « Activer », they are still to be offered.
 */
export const toEffectiveStatus = (
  status: NotificationStatus,
  record: NotificationRecord,
): NotificationStatus => {
  if (status === NotificationStatus.ENABLED && !record.hasAccepted) {
    return NotificationStatus.ASKABLE;
  }

  return status;
};

/**
 * Whether nothing keeps this phone reachable any more. The address alone also counts: it may have
 * been written down before the app noted that the phone was receiving.
 */
export const isForgotten = (record: NotificationRecord): boolean =>
  record.registeredAddress === null && !record.isMaybeReceiving;

/** The record once the server has no registration of the address left to forget. */
export const withoutAddressToRemove = (
  record: NotificationRecord,
  address: PushAddress,
): NotificationRecord => ({
  ...record,
  addressesToRemove: record.addressesToRemove.filter((pending) => pending !== address),
});

/**
 * The record once the registered address is given up: the server still has to forget it, and the
 * phone to stop receiving.
 */
export const withoutRegisteredAddress = (record: NotificationRecord): NotificationRecord => {
  const address = record.registeredAddress;
  if (address === null) {
    return record;
  }
  const others = withoutAddressToRemove(record, address).addressesToRemove;

  return {
    ...record,
    registeredAddress: null,
    addressesToRemove: [...others, address],
    isMaybeReceiving: true,
  };
};

/**
 * The record once the address is about to be given to the server. When the phone changed
 * address, the server would keep writing to the former one: it becomes an address to remove.
 */
export const withRegisteredAddress = (
  record: NotificationRecord,
  address: PushAddress,
): NotificationRecord => {
  if (record.registeredAddress === address) {
    return record;
  }

  return { ...withoutRegisteredAddress(record), registeredAddress: address };
};

/**
 * Gives the answer when it comes in time, the fallback otherwise. The awaited work is not
 * cancelled: it goes on by itself.
 */
export const waitAtMost = async <T>(
  answer: PromiseLike<T>,
  maxDurationMs: number,
  fallback: T,
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), maxDurationMs);
  });
  const first = await Promise.race([answer, timeout]);
  clearTimeout(timer);

  return first;
};
