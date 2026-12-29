import { ResultAsync, err, ok, okAsync, type Result } from 'neverthrow';

import {
  isForgotten,
  toEffectiveStatus,
  waitAtMost,
  withRegisteredAddress,
  withoutAddressToRemove,
  withoutRegisteredAddress,
} from './helper';
import {
  NotificationErrorCode,
  NotificationStatus,
  type NotificationError,
  type NotificationPortError,
  type NotificationRecord,
  type NotificationService,
  type NotificationServiceParams,
  type PushAddress,
} from './types';
import { DomainErrorCode } from '../shared/types';

/**
 * Longest time a sign-out, or a refresh that finds the notifications turned off, waits for the
 * phone to be forgotten: the rest goes on by itself.
 */
const MAX_FORGET_DURATION_MS = 3000;

/**
 * Longest time to get the address. The request may never answer on a bad network, and every
 * later registration or removal waits for it. Giving up is safe: the server does not know yet.
 */
const MAX_ADDRESS_DURATION_MS = 15000;

/**
 * Longest time the next registrations wait for the phone to stop receiving. Longer than the
 * others: a stop that ended after a newer registration would undo it until its next renewal.
 */
const MAX_STOP_DURATION_MS = 30000;

/** What the phone remembers, and the status that follows from it. */
interface NotificationState {
  record: NotificationRecord;
  status: NotificationStatus;
}

const toPhoneNotRegistered = (error: NotificationPortError): NotificationError => ({
  code: NotificationErrorCode.PHONE_NOT_REGISTERED,
  reason: error.code,
});

export const createNotificationService = (
  params: NotificationServiceParams,
): NotificationService => {
  const { notificationMemory, phoneRepository, pushNotifications } = params;

  // Registrations and removals run one after the other. The address of a phone stays the same
  // from one account to the next: a removal that reached the server after a newer registration
  // would silence the account that has just signed in.
  let queue: Promise<unknown> = Promise.resolve();

  // Grows each time the phone is forgotten, because an account leaves it or because the
  // notifications were turned off: a registration asked for before that must not bring it back.
  let departureCount = 0;

  const enqueue = <T, E>(operation: () => Promise<Result<T, E>>): ResultAsync<T, E> => {
    const run = queue.then(operation);
    queue = run.catch(() => undefined);

    return new ResultAsync(run);
  };

  const updateRecord = (
    change: (record: NotificationRecord) => NotificationRecord,
  ): Result<void, NotificationPortError> =>
    notificationMemory.read().andThen((record) => notificationMemory.write(change(record)));

  const noteMaybeReceiving = (): Result<void, NotificationPortError> =>
    notificationMemory.read().andThen((record) => {
      if (record.isMaybeReceiving) {
        return ok(undefined);
      }

      return notificationMemory.write({ ...record, isMaybeReceiving: true });
    });

  const readState = (): ResultAsync<NotificationState, NotificationPortError> =>
    pushNotifications
      .getStatus()
      .andThen((status) =>
        notificationMemory
          .read()
          .map((record) => ({ record, status: toEffectiveStatus(status, record) })),
      );

  // Only a phone that allows the notifications depends on the choice made in the app: what the
  // others answer stays true when the memory cannot be read.
  const getStatus: NotificationService['getStatus'] = () =>
    pushNotifications.getStatus().andThen((status) => {
      if (status !== NotificationStatus.ENABLED) {
        return ok(status);
      }

      return notificationMemory.read().map((record) => toEffectiveStatus(status, record));
    });

  const removeAddress = (address: PushAddress): ResultAsync<void, NotificationPortError> =>
    phoneRepository
      .unregister(address)
      .andThen(() => updateRecord((record) => withoutAddressToRemove(record, address)));

  // Only runs inside the queue. An address that fails stays written down, and the others are
  // still tried.
  const removePendingAddresses = async (): Promise<Result<void, NotificationPortError>> => {
    const record = notificationMemory.read();
    if (record.isErr()) {
      return err(record.error);
    }
    let outcome: Result<void, NotificationPortError> = ok(undefined);
    for (const address of record.value.addressesToRemove) {
      const removal = await removeAddress(address);
      if (removal.isErr()) {
        outcome = removal;
      }
    }

    return outcome;
  };

  // Only runs inside the queue.
  const registerPhone = async (
    departureCountAtStart: number,
  ): Promise<Result<void, NotificationPortError>> => {
    if (departureCountAtStart !== departureCount) {
      return ok(undefined);
    }
    // Written down before asking: a request cut short halfway may still leave the phone receiving.
    const noted = noteMaybeReceiving();
    if (noted.isErr()) {
      return noted;
    }
    const answer = pushNotifications.getAddress();
    // An answer that comes after it was given up may start a phone that was stopped meanwhile:
    // noted again, it is stopped the next time the phone is to be forgotten.
    void answer.then(noteMaybeReceiving);
    const address = await waitAtMost(
      answer,
      MAX_ADDRESS_DURATION_MS,
      err({ code: DomainErrorCode.OFFLINE }),
    );
    if (address.isErr()) {
      return err(address.error);
    }
    if (departureCountAtStart !== departureCount) {
      return ok(undefined);
    }

    // Written down before the server knows it: an app closed in between, or an answer that gets
    // lost, still leaves an address to remove at the sign-out.
    const written = updateRecord((record) => withRegisteredAddress(record, address.value));
    if (written.isErr()) {
      return written;
    }
    const registration = await phoneRepository.register(address.value);
    if (registration.isErr()) {
      return registration;
    }
    // The account left meanwhile: the removal waiting in the queue undoes this registration.
    if (departureCountAtStart !== departureCount) {
      return ok(undefined);
    }

    // This registration replaces the one an earlier account left to remove. The removals that
    // remain are those of former addresses: what fails is tried again later.
    const isUpToDate = updateRecord((record) => withoutAddressToRemove(record, address.value));
    if (isUpToDate.isOk()) {
      await removePendingAddresses();
    }

    return ok(undefined);
  };

  const enqueueRegistration = (
    departureCountAtStart: number,
  ): ResultAsync<void, NotificationError> =>
    enqueue(() => registerPhone(departureCountAtStart)).mapErr(toPhoneNotRegistered);

  const enable: NotificationService['enable'] = () => {
    const departureCountAtStart = departureCount;

    return pushNotifications
      .getStatus()
      .andThen((status): ResultAsync<NotificationStatus, NotificationPortError> => {
        // Nothing is asked: the invitation stays due for the day this phone is supported.
        if (status === NotificationStatus.UNSUPPORTED) {
          return okAsync(status);
        }

        // Before the question of the phone, whose answer may come later from its settings. Without
        // a trace of the choice, the next opening would forget the phone: better to say it now.
        return updateRecord((record) => ({
          ...record,
          hasAsked: true,
          hasAccepted: true,
        })).asyncAndThen(() => pushNotifications.requestPermission());
      })
      .andThen((status): ResultAsync<NotificationStatus, NotificationError> => {
        if (status !== NotificationStatus.ENABLED) {
          return okAsync(status);
        }

        return enqueueRegistration(departureCountAtStart).map(() => status);
      });
  };

  const isInvitationDue: NotificationService['isInvitationDue'] = () =>
    readState().map(
      ({ record, status }) => status === NotificationStatus.ASKABLE && !record.hasAsked,
    );

  const postponeInvitation: NotificationService['postponeInvitation'] = () =>
    updateRecord((record) => ({ ...record, hasAsked: true }));

  const forgetPhone: NotificationService['forgetPhone'] = () => {
    departureCount += 1;
    // Written down first: an app closed right after the sign-out finishes at the next launch.
    updateRecord(withoutRegisteredAddress);

    // Only runs inside the queue: a registration that was on its way has noted by then that the
    // phone may be receiving.
    const stopReceiving = async () => {
      const record = notificationMemory.read();
      // A phone that never asked for an address has nothing to stop. When the memory cannot be
      // read, stopping is all that is left to do.
      if (record.isOk() && isForgotten(record.value)) {
        return;
      }
      const stop = await waitAtMost(
        pushNotifications.stopReceiving(),
        MAX_STOP_DURATION_MS,
        err({ code: DomainErrorCode.OFFLINE }),
      );
      // A stop that failed stays noted: it is tried again the next time the phone is forgotten.
      if (stop.isOk()) {
        updateRecord((current) => ({ ...current, isMaybeReceiving: false }));
      }
    };

    const removal = enqueue(async () => {
      await Promise.all([stopReceiving(), removePendingAddresses()]);

      return ok(undefined);
    });
    const end = Promise.all([pushNotifications.clearDisplayed(), removal]).then(() => undefined);

    return ResultAsync.fromSafePromise(waitAtMost(end, MAX_FORGET_DURATION_MS, undefined));
  };

  const refreshRegistration: NotificationService['refreshRegistration'] = () => {
    const departureCountAtStart = departureCount;

    return readState().andThen(({ record, status }): ResultAsync<void, NotificationError> => {
      if (status === NotificationStatus.ENABLED) {
        return enqueueRegistration(departureCountAtStart);
      }
      // An unsupported phone says nothing of what its user wants. Any other one that is still
      // registered, or on its way to be, was turned off in its settings: the server must not keep
      // its address, nor the phone go on receiving.
      if (status !== NotificationStatus.UNSUPPORTED && !isForgotten(record)) {
        return forgetPhone();
      }

      return okAsync(undefined);
    });
  };

  return {
    getStatus,
    enable,
    isInvitationDue,
    postponeInvitation,
    refreshRegistration,
    forgetPhone,
    retryPendingRemoval: () => enqueue(removePendingAddresses),
    watchTaps: (onTap) => pushNotifications.watchTaps(onTap),
  };
};
