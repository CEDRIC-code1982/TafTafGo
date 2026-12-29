import { ResultAsync, err, errAsync, ok, okAsync, type Result } from 'neverthrow';

import { createNotificationService } from '../../src/notification/notificationService';
import {
  NotificationErrorCode,
  NotificationScreen,
  NotificationStatus,
  type NotificationMemory,
  type NotificationPortError,
  type NotificationRecord,
  type PhoneRepository,
  type PushNotifications,
} from '../../src/notification/types';
import { toGroupId } from '../../src/shared/ids';
import { DomainErrorCode } from '../../src/shared/types';

const ADDRESS = 'address-1';
const FORMER_ADDRESS = 'address-0';
const OFFLINE = { code: DomainErrorCode.OFFLINE };
const UNREADABLE = { code: DomainErrorCode.UNEXPECTED };

const EMPTY_RECORD: NotificationRecord = {
  hasAsked: false,
  hasAccepted: false,
  registeredAddress: null,
  addressesToRemove: [],
  isMaybeReceiving: false,
};

/** The user turned the notifications on in the app. */
const ACCEPTED_RECORD: NotificationRecord = { ...EMPTY_RECORD, hasAccepted: true };

/** A phone where notifications are allowed, unless a test says otherwise. */
const createFakePushNotifications = (): jest.Mocked<PushNotifications> => ({
  getStatus: jest.fn<
    ReturnType<PushNotifications['getStatus']>,
    Parameters<PushNotifications['getStatus']>
  >(() => okAsync(NotificationStatus.ENABLED)),
  requestPermission: jest.fn<
    ReturnType<PushNotifications['requestPermission']>,
    Parameters<PushNotifications['requestPermission']>
  >(() => okAsync(NotificationStatus.ENABLED)),
  getAddress: jest.fn<
    ReturnType<PushNotifications['getAddress']>,
    Parameters<PushNotifications['getAddress']>
  >(() => okAsync(ADDRESS)),
  stopReceiving: jest.fn<
    ReturnType<PushNotifications['stopReceiving']>,
    Parameters<PushNotifications['stopReceiving']>
  >(() => okAsync(undefined)),
  clearDisplayed: jest.fn<
    ReturnType<PushNotifications['clearDisplayed']>,
    Parameters<PushNotifications['clearDisplayed']>
  >(() => okAsync(undefined)),
  watchTaps: jest.fn<
    ReturnType<PushNotifications['watchTaps']>,
    Parameters<PushNotifications['watchTaps']>
  >(() => ok(() => undefined)),
});

/** A server that remembers which addresses it writes to. */
const createFakeServer = () => {
  const addresses = new Set<string>();
  const phoneRepository: jest.Mocked<PhoneRepository> = {
    register: jest.fn<
      ReturnType<PhoneRepository['register']>,
      Parameters<PhoneRepository['register']>
    >((address) => {
      addresses.add(address);

      return okAsync(undefined);
    }),
    unregister: jest.fn<
      ReturnType<PhoneRepository['unregister']>,
      Parameters<PhoneRepository['unregister']>
    >((address) => {
      addresses.delete(address);

      return okAsync(undefined);
    }),
  };

  return { addresses, phoneRepository };
};

/** A memory that starts with the given record and gives back what was written last. */
const createFakeMemory = (initial: Partial<NotificationRecord> = {}) => {
  let record: NotificationRecord = { ...EMPTY_RECORD, ...initial };
  const notificationMemory: jest.Mocked<NotificationMemory> = {
    read: jest.fn<ReturnType<NotificationMemory['read']>, Parameters<NotificationMemory['read']>>(
      () => ok(record),
    ),
    write: jest.fn<
      ReturnType<NotificationMemory['write']>,
      Parameters<NotificationMemory['write']>
    >((next) => {
      record = next;

      return ok(undefined);
    }),
  };

  return { notificationMemory, getRecord: () => record };
};

const createFixture = (initial: Partial<NotificationRecord> = {}) => {
  const pushNotifications = createFakePushNotifications();
  const { addresses, phoneRepository } = createFakeServer();
  const { notificationMemory, getRecord } = createFakeMemory(initial);
  const service = createNotificationService({
    notificationMemory,
    phoneRepository,
    pushNotifications,
  });

  return { addresses, getRecord, notificationMemory, phoneRepository, pushNotifications, service };
};

/** A call that answers only when the test says so. */
const createPendingCall = <T>() => {
  let settle: (result: Result<T, NotificationPortError>) => void = () => undefined;
  const promise = new Promise<Result<T, NotificationPortError>>((resolve) => {
    settle = resolve;
  });

  return {
    answer: new ResultAsync(promise),
    settle: (result: Result<T, NotificationPortError>) => settle(result),
  };
};

/** Lets every promise that can settle do so. */
const flushPromises = () => jest.advanceTimersByTimeAsync(0);

describe('notificationService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives the status of the phone', async () => {
    const { pushNotifications, service } = createFixture();
    pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));

    expect((await service.getStatus())._unsafeUnwrap()).toBe(NotificationStatus.BLOCKED);
  });

  it.each([
    [false, NotificationStatus.ASKABLE],
    [true, NotificationStatus.ENABLED],
  ])(
    'when the phone allows them and accepted in the app is %s, gives the status %s',
    async (hasAccepted, status) => {
      const { service } = createFixture({ hasAccepted });

      expect((await service.getStatus())._unsafeUnwrap()).toBe(status);
    },
  );

  it('gives the error of a memory it cannot read instead of a status', async () => {
    const { notificationMemory, service } = createFixture();
    notificationMemory.read.mockReturnValue(err(UNREADABLE));

    expect((await service.getStatus())._unsafeUnwrapErr()).toEqual(UNREADABLE);
  });

  it.each([NotificationStatus.UNSUPPORTED, NotificationStatus.BLOCKED, NotificationStatus.ASKABLE])(
    'gives the status %s of the phone even when the memory cannot be read',
    async (status) => {
      const { notificationMemory, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValue(okAsync(status));
      notificationMemory.read.mockReturnValue(err(UNREADABLE));

      expect((await service.getStatus())._unsafeUnwrap()).toBe(status);
    },
  );

  it('passes the taps on', () => {
    const { pushNotifications, service } = createFixture();
    const stop = jest.fn();
    pushNotifications.watchTaps.mockImplementation((onTap) => {
      onTap({
        screen: NotificationScreen.BALANCES,
        groupId: toGroupId('group-1')._unsafeUnwrap(),
      });

      return ok(stop);
    });
    const handleTap = jest.fn();

    const watching = service.watchTaps(handleTap);

    expect(handleTap).toHaveBeenCalledWith({ screen: 'BALANCES', groupId: 'group-1' });
    expect(watching._unsafeUnwrap()).toBe(stop);
  });

  describe('enable', () => {
    it('asks for the permission, then registers the phone', async () => {
      const { addresses, getRecord, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));

      const result = await service.enable();

      expect(result._unsafeUnwrap()).toBe(NotificationStatus.ENABLED);
      expect(addresses).toEqual(new Set([ADDRESS]));
      expect(getRecord()).toEqual({
        hasAsked: true,
        hasAccepted: true,
        registeredAddress: ADDRESS,
        addressesToRemove: [],
        isMaybeReceiving: true,
      });
    });

    it('registers a phone that allowed them before the user accepted in the app', async () => {
      const { addresses, getRecord, service } = createFixture();

      expect((await service.enable())._unsafeUnwrap()).toBe(NotificationStatus.ENABLED);

      expect(addresses).toEqual(new Set([ADDRESS]));
      expect(getRecord().hasAccepted).toBe(true);
    });

    it('gives the refusal as a status and registers nothing', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));
      pushNotifications.requestPermission.mockReturnValue(okAsync(NotificationStatus.BLOCKED));

      const result = await service.enable();

      expect(result._unsafeUnwrap()).toBe(NotificationStatus.BLOCKED);
      expect(getRecord()).toEqual({ ...ACCEPTED_RECORD, hasAsked: true });
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('registers at the next opening a phone that refused, then was allowed in its settings', async () => {
      const { addresses, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValueOnce(okAsync(NotificationStatus.ASKABLE));
      pushNotifications.requestPermission.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      await service.enable();
      expect(addresses.size).toBe(0);

      await service.refreshRegistration();

      expect(addresses).toEqual(new Set([ADDRESS]));
    });

    it('asks nothing on an unsupported phone and keeps the invitation for later', async () => {
      const { getRecord, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.UNSUPPORTED));

      const result = await service.enable();

      expect(result._unsafeUnwrap()).toBe(NotificationStatus.UNSUPPORTED);
      expect(pushNotifications.requestPermission).not.toHaveBeenCalled();
      expect(getRecord()).toEqual(EMPTY_RECORD);
    });

    it('says that the phone is not registered when the server is out of reach', async () => {
      const { getRecord, phoneRepository, service } = createFixture();
      phoneRepository.register.mockReturnValue(errAsync(OFFLINE));

      const result = await service.enable();

      expect(result._unsafeUnwrapErr()).toEqual({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      });
      expect(getRecord().registeredAddress).toBe(ADDRESS);
    });

    it('says that the phone is not registered when it has no address', async () => {
      const { phoneRepository, pushNotifications, service } = createFixture();
      pushNotifications.getAddress.mockReturnValue(errAsync(UNREADABLE));

      const result = await service.enable();

      expect(result._unsafeUnwrapErr()).toEqual({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.UNEXPECTED,
      });
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('gives up on an address that never comes', async () => {
      const { pushNotifications, service } = createFixture();
      pushNotifications.getAddress.mockReturnValue(createPendingCall<string>().answer);

      const enabling = service.enable();
      await jest.advanceTimersByTimeAsync(15000);

      expect((await enabling)._unsafeUnwrapErr()).toEqual({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      });
    });

    it('asks nothing when the choice cannot be written down', async () => {
      const { notificationMemory, phoneRepository, pushNotifications, service } = createFixture();
      notificationMemory.write.mockReturnValue(err(UNREADABLE));

      const result = await service.enable();

      expect(result._unsafeUnwrapErr()).toEqual(UNREADABLE);
      expect(pushNotifications.requestPermission).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('does not register a phone whose address cannot be written down', async () => {
      const { notificationMemory, phoneRepository, service } = createFixture();
      notificationMemory.write.mockImplementation((record) =>
        record.registeredAddress === null ? ok(undefined) : err(UNREADABLE),
      );

      const result = await service.enable();

      expect(result._unsafeUnwrapErr()).toEqual({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.UNEXPECTED,
      });
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('asks for no address when it cannot note that the phone may be receiving', async () => {
      const { notificationMemory, pushNotifications, service } = createFixture();
      notificationMemory.write.mockImplementation((record) =>
        record.isMaybeReceiving ? err(UNREADABLE) : ok(undefined),
      );

      const result = await service.enable();

      expect(result._unsafeUnwrapErr()).toEqual({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.UNEXPECTED,
      });
      expect(pushNotifications.getAddress).not.toHaveBeenCalled();
    });

    it('gives the error of the permission dialog', async () => {
      const { pushNotifications, service } = createFixture();
      pushNotifications.requestPermission.mockReturnValue(errAsync(UNREADABLE));

      expect((await service.enable())._unsafeUnwrapErr()).toEqual(UNREADABLE);
    });
  });

  describe('invitation', () => {
    it.each([
      [NotificationStatus.ASKABLE, false, true],
      [NotificationStatus.ASKABLE, true, false],
      // Older Androids allow them from the installation: the user has not chosen anything yet.
      [NotificationStatus.ENABLED, false, true],
      [NotificationStatus.ENABLED, true, false],
      [NotificationStatus.BLOCKED, false, false],
      [NotificationStatus.UNSUPPORTED, false, false],
    ])('when %s and already asked is %s, is due: %s', async (status, hasAsked, isDue) => {
      const { pushNotifications, service } = createFixture({ hasAsked });
      pushNotifications.getStatus.mockReturnValue(okAsync(status));

      expect((await service.isInvitationDue())._unsafeUnwrap()).toBe(isDue);
    });

    it('is not due on a phone where they are turned on', async () => {
      const { service } = createFixture(ACCEPTED_RECORD);

      expect((await service.isInvitationDue())._unsafeUnwrap()).toBe(false);
    });

    it('is not offered again once put off', async () => {
      const { pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));

      expect(service.postponeInvitation().isOk()).toBe(true);

      expect((await service.isInvitationDue())._unsafeUnwrap()).toBe(false);
    });

    it('is not offered again to the next account of the phone', async () => {
      const { pushNotifications, service } = createFixture({ hasAsked: true });
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));

      await service.forgetPhone();

      expect((await service.isInvitationDue())._unsafeUnwrap()).toBe(false);
    });
  });

  describe('refreshRegistration', () => {
    it('renews the registration without asking for anything', async () => {
      const { phoneRepository, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });

      const result = await service.refreshRegistration();

      expect(result.isOk()).toBe(true);
      expect(phoneRepository.register).toHaveBeenCalledWith(ADDRESS);
      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      expect(pushNotifications.requestPermission).not.toHaveBeenCalled();
    });

    it.each([
      NotificationStatus.ASKABLE,
      NotificationStatus.BLOCKED,
      NotificationStatus.UNSUPPORTED,
    ])('does nothing on an unregistered phone whose status is %s', async (status) => {
      const { phoneRepository, pushNotifications, service } = createFixture(ACCEPTED_RECORD);
      pushNotifications.getStatus.mockReturnValue(okAsync(status));

      const result = await service.refreshRegistration();

      expect(result.isOk()).toBe(true);
      expect(pushNotifications.getAddress).not.toHaveBeenCalled();
      expect(pushNotifications.stopReceiving).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('does not register a phone whose user has not accepted in the app', async () => {
      const { phoneRepository, pushNotifications, service } = createFixture();

      const result = await service.refreshRegistration();

      expect(result.isOk()).toBe(true);
      expect(pushNotifications.getAddress).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it.each([
      [NotificationStatus.BLOCKED, true],
      [NotificationStatus.ASKABLE, true],
      // Registered by a version of the app that did not ask first.
      [NotificationStatus.ENABLED, false],
    ])(
      'forgets a registered phone whose status is %s and accepted in the app is %s',
      async (status, hasAccepted) => {
        const { addresses, getRecord, pushNotifications, service } = createFixture({
          hasAsked: true,
          hasAccepted,
          registeredAddress: ADDRESS,
        });
        addresses.add(ADDRESS);
        pushNotifications.getStatus.mockReturnValue(okAsync(status));

        const result = await service.refreshRegistration();

        expect(result.isOk()).toBe(true);
        expect(addresses.size).toBe(0);
        expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(1);
        expect(getRecord()).toEqual({ ...EMPTY_RECORD, hasAsked: true, hasAccepted });
      },
    );

    it('does not take a phone allowed in its settings after « Plus tard » for a yes', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture();
      pushNotifications.getStatus.mockReturnValueOnce(okAsync(NotificationStatus.ASKABLE));
      expect((await service.isInvitationDue())._unsafeUnwrap()).toBe(true);
      service.postponeInvitation();

      expect((await service.getStatus())._unsafeUnwrap()).toBe(NotificationStatus.ASKABLE);
      expect((await service.refreshRegistration()).isOk()).toBe(true);

      expect(getRecord()).toEqual({ ...EMPTY_RECORD, hasAsked: true });
      expect(pushNotifications.getAddress).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });

    it('stops a phone turned off after its address never came', async () => {
      const { getRecord, pushNotifications, service } = createFixture(ACCEPTED_RECORD);
      pushNotifications.getAddress.mockReturnValueOnce(createPendingCall<string>().answer);
      const refreshing = service.refreshRegistration();
      await jest.advanceTimersByTimeAsync(15000);
      expect((await refreshing).isErr()).toBe(true);
      expect(getRecord().isMaybeReceiving).toBe(true);

      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      await service.refreshRegistration();

      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(1);
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('drops the registration of a phone turned off before its address came', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } =
        createFixture(ACCEPTED_RECORD);
      const address = createPendingCall<string>();
      pushNotifications.getAddress.mockReturnValueOnce(address.answer);
      const registering = service.refreshRegistration();
      await flushPromises();

      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      const forgetting = service.refreshRegistration();
      await flushPromises();
      address.settle(ok(ADDRESS));
      await registering;
      await forgetting;

      expect(phoneRepository.register).not.toHaveBeenCalled();
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('tries again at the next opening to stop a phone that could not be stopped', async () => {
      const { getRecord, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      pushNotifications.stopReceiving.mockReturnValueOnce(errAsync(OFFLINE));
      await service.refreshRegistration();
      expect(getRecord()).toEqual({ ...ACCEPTED_RECORD, isMaybeReceiving: true });

      await service.refreshRegistration();
      await service.refreshRegistration();

      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(2);
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('stops again a phone whose address came after it was stopped', async () => {
      const { getRecord, pushNotifications, service } = createFixture(ACCEPTED_RECORD);
      const address = createPendingCall<string>();
      pushNotifications.getAddress.mockReturnValueOnce(address.answer);
      const registering = service.refreshRegistration();
      await jest.advanceTimersByTimeAsync(15000);
      await registering;
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      await service.refreshRegistration();
      expect(getRecord()).toEqual(ACCEPTED_RECORD);

      address.settle(ok(ADDRESS));
      await flushPromises();
      expect(getRecord().isMaybeReceiving).toBe(true);
      await service.refreshRegistration();

      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(2);
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('never forgets a registered phone that says it is unsupported', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.UNSUPPORTED));

      await service.refreshRegistration();

      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      expect(pushNotifications.stopReceiving).not.toHaveBeenCalled();
      expect(getRecord().registeredAddress).toBe(ADDRESS);
    });

    it('does nothing when the status cannot be read', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      pushNotifications.getStatus.mockReturnValue(errAsync(UNREADABLE));

      const result = await service.refreshRegistration();

      expect(result._unsafeUnwrapErr()).toEqual(UNREADABLE);
      expect(phoneRepository.register).not.toHaveBeenCalled();
      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      expect(pushNotifications.stopReceiving).not.toHaveBeenCalled();
      expect(getRecord().registeredAddress).toBe(ADDRESS);
    });

    it('does nothing when the memory cannot be read', async () => {
      const { notificationMemory, phoneRepository, pushNotifications, service } = createFixture();
      notificationMemory.read.mockReturnValue(err(UNREADABLE));

      const result = await service.refreshRegistration();

      expect(result._unsafeUnwrapErr()).toEqual(UNREADABLE);
      expect(phoneRepository.register).not.toHaveBeenCalled();
      expect(pushNotifications.stopReceiving).not.toHaveBeenCalled();
    });

    it('writes the address down when they are turned off without network', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      pushNotifications.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
      phoneRepository.unregister.mockReturnValue(errAsync(OFFLINE));

      expect((await service.refreshRegistration()).isOk()).toBe(true);

      expect(getRecord()).toEqual({ ...ACCEPTED_RECORD, addressesToRemove: [ADDRESS] });
    });

    it('registers again once they are turned back on in the settings', async () => {
      const { addresses, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      addresses.add(ADDRESS);
      pushNotifications.getStatus.mockReturnValueOnce(okAsync(NotificationStatus.BLOCKED));
      await service.refreshRegistration();
      expect(addresses.size).toBe(0);

      await service.refreshRegistration();

      expect(addresses).toEqual(new Set([ADDRESS]));
    });

    it('removes the former address when the phone changed address', async () => {
      const { addresses, getRecord, service } = createFixture({
        hasAccepted: true,
        registeredAddress: FORMER_ADDRESS,
      });
      addresses.add(FORMER_ADDRESS);

      await service.refreshRegistration();

      expect(addresses).toEqual(new Set([ADDRESS]));
      expect(getRecord()).toMatchObject({ registeredAddress: ADDRESS, addressesToRemove: [] });
    });

    it('keeps the former address to remove when its removal fails', async () => {
      const { getRecord, phoneRepository, service } = createFixture({
        hasAccepted: true,
        registeredAddress: FORMER_ADDRESS,
      });
      phoneRepository.unregister.mockReturnValue(errAsync(OFFLINE));

      const result = await service.refreshRegistration();

      expect(result.isOk()).toBe(true);
      expect(getRecord()).toMatchObject({
        registeredAddress: ADDRESS,
        addressesToRemove: [FORMER_ADDRESS],
      });
    });

    it('registers again at the next opening after a failure', async () => {
      const { addresses, phoneRepository, service } = createFixture(ACCEPTED_RECORD);
      phoneRepository.register.mockReturnValueOnce(errAsync(OFFLINE));

      expect((await service.refreshRegistration()).isErr()).toBe(true);
      expect((await service.refreshRegistration()).isOk()).toBe(true);

      expect(addresses).toEqual(new Set([ADDRESS]));
    });
  });

  describe('forgetPhone', () => {
    it('makes the server and the phone forget each other', async () => {
      const { addresses, getRecord, pushNotifications, service } = createFixture({
        hasAsked: true,
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      addresses.add(ADDRESS);

      const result = await service.forgetPhone();

      expect(result.isOk()).toBe(true);
      expect(addresses.size).toBe(0);
      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(1);
      expect(pushNotifications.clearDisplayed).toHaveBeenCalledTimes(1);
      // The choice belongs to the phone: it stays for the next account.
      expect(getRecord()).toEqual({ ...ACCEPTED_RECORD, hasAsked: true });
    });

    it('writes the address down when everything fails offline', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } = createFixture({
        registeredAddress: ADDRESS,
      });
      phoneRepository.unregister.mockReturnValue(errAsync(OFFLINE));
      pushNotifications.stopReceiving.mockReturnValue(errAsync(OFFLINE));
      pushNotifications.clearDisplayed.mockReturnValue(errAsync(OFFLINE));

      const result = await service.forgetPhone();

      expect(result.isOk()).toBe(true);
      expect(getRecord()).toEqual({
        ...EMPTY_RECORD,
        addressesToRemove: [ADDRESS],
        isMaybeReceiving: true,
      });
    });

    it('stops waiting after a few seconds and lets the removal finish by itself', async () => {
      const { getRecord, phoneRepository, service } = createFixture({
        registeredAddress: ADDRESS,
      });
      const removal = createPendingCall<void>();
      phoneRepository.unregister.mockReturnValue(removal.answer);
      const handleEnd = jest.fn();

      void service.forgetPhone().then(handleEnd);
      await jest.advanceTimersByTimeAsync(2999);
      expect(handleEnd).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      expect(handleEnd).toHaveBeenCalledTimes(1);
      expect(getRecord().addressesToRemove).toEqual([ADDRESS]);

      removal.settle(ok(undefined));
      await flushPromises();

      expect(getRecord().addressesToRemove).toEqual([]);
    });

    it('stops nothing on a phone that was never registered', async () => {
      const { phoneRepository, pushNotifications, service } = createFixture();

      await service.forgetPhone();

      expect(pushNotifications.stopReceiving).not.toHaveBeenCalled();
      expect(phoneRepository.unregister).not.toHaveBeenCalled();
    });

    it('still stops the phone when its memory cannot be read', async () => {
      const { notificationMemory, pushNotifications, service } = createFixture();
      notificationMemory.read.mockReturnValue(err(UNREADABLE));

      const result = await service.forgetPhone();

      expect(result.isOk()).toBe(true);
      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(1);
    });

    it('undoes a registration that was on its way', async () => {
      const { addresses, getRecord, phoneRepository, service } = createFixture(ACCEPTED_RECORD);
      const registration = createPendingCall<void>();
      phoneRepository.register.mockReturnValueOnce(registration.answer);

      const refreshing = service.refreshRegistration();
      await flushPromises();
      const forgetting = service.forgetPhone();
      await flushPromises();
      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      addresses.add(ADDRESS);
      registration.settle(ok(undefined));
      await refreshing;
      await forgetting;

      expect(addresses.size).toBe(0);
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('removes the address, then lets the next account register, once the server is given up', async () => {
      const { addresses, getRecord, phoneRepository, service } = createFixture(ACCEPTED_RECORD);
      const registration = createPendingCall<void>();
      phoneRepository.register.mockReturnValueOnce(registration.answer);

      const refreshing = service.refreshRegistration();
      await flushPromises();
      const forgetting = service.forgetPhone();
      const refreshingNext = service.refreshRegistration();
      await flushPromises();
      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      registration.settle(err(OFFLINE));

      expect((await refreshing).isErr()).toBe(true);
      await forgetting;
      expect((await refreshingNext).isOk()).toBe(true);
      expect(phoneRepository.unregister).toHaveBeenCalledWith(ADDRESS);
      expect(addresses).toEqual(new Set([ADDRESS]));
      expect(getRecord()).toMatchObject({ registeredAddress: ADDRESS, addressesToRemove: [] });
    });

    it('lets the next account register when the phone never says it has stopped', async () => {
      const { addresses, phoneRepository, pushNotifications, service } = createFixture({
        hasAccepted: true,
        registeredAddress: ADDRESS,
      });
      pushNotifications.stopReceiving.mockReturnValue(createPendingCall<void>().answer);

      void service.forgetPhone();
      const refreshing = service.refreshRegistration();
      await jest.advanceTimersByTimeAsync(29999);
      expect(phoneRepository.register).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);

      expect((await refreshing).isOk()).toBe(true);
      expect(addresses).toEqual(new Set([ADDRESS]));
    });

    it('stops a registration that had no address yet', async () => {
      const { getRecord, phoneRepository, pushNotifications, service } =
        createFixture(ACCEPTED_RECORD);
      const address = createPendingCall<string>();
      pushNotifications.getAddress.mockReturnValueOnce(address.answer);

      const refreshing = service.refreshRegistration();
      await flushPromises();
      const forgetting = service.forgetPhone();
      address.settle(ok(ADDRESS));
      await refreshing;
      await forgetting;

      expect(phoneRepository.register).not.toHaveBeenCalled();
      expect(pushNotifications.stopReceiving).toHaveBeenCalledTimes(1);
      expect(getRecord()).toEqual(ACCEPTED_RECORD);
    });

    it('drops a registration that was still waiting for its turn', async () => {
      const { phoneRepository, pushNotifications, service } = createFixture();
      const dialog = createPendingCall<NotificationStatus>();
      pushNotifications.requestPermission.mockReturnValue(dialog.answer);

      const enabling = service.enable();
      await flushPromises();
      await service.forgetPhone();
      dialog.settle(ok(NotificationStatus.ENABLED));

      expect((await enabling).isOk()).toBe(true);
      expect(pushNotifications.getAddress).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();
    });
  });

  describe('retryPendingRemoval', () => {
    it('removes what an offline sign-out left', async () => {
      const { addresses, getRecord, phoneRepository, service } = createFixture({
        registeredAddress: ADDRESS,
      });
      addresses.add(ADDRESS);
      phoneRepository.unregister.mockReturnValueOnce(errAsync(OFFLINE));
      await service.forgetPhone();
      expect(addresses).toEqual(new Set([ADDRESS]));

      const result = await service.retryPendingRemoval();

      expect(result.isOk()).toBe(true);
      expect(addresses.size).toBe(0);
      expect(getRecord()).toEqual(EMPTY_RECORD);
    });

    it('calls nobody when nothing is left to remove', async () => {
      const { phoneRepository, service } = createFixture({ registeredAddress: ADDRESS });

      await service.retryPendingRemoval();

      expect(phoneRepository.unregister).not.toHaveBeenCalled();
    });

    it('tries every address and keeps those that fail', async () => {
      const { getRecord, phoneRepository, service } = createFixture({
        addressesToRemove: [FORMER_ADDRESS, ADDRESS],
      });
      phoneRepository.unregister.mockReturnValueOnce(errAsync(OFFLINE));

      const result = await service.retryPendingRemoval();

      expect(result._unsafeUnwrapErr()).toEqual(OFFLINE);
      expect(getRecord().addressesToRemove).toEqual([FORMER_ADDRESS]);
    });

    it('gives the error of a memory it cannot read', async () => {
      const { notificationMemory, service } = createFixture();
      notificationMemory.read.mockReturnValue(err(UNREADABLE));

      expect((await service.retryPendingRemoval())._unsafeUnwrapErr()).toEqual(UNREADABLE);
    });

    it('never deletes the registration of the account that has signed in since', async () => {
      const { addresses, getRecord, phoneRepository, service } = createFixture({
        hasAccepted: true,
        addressesToRemove: [ADDRESS],
      });

      await service.refreshRegistration();
      await service.retryPendingRemoval();

      expect(phoneRepository.unregister).not.toHaveBeenCalled();
      expect(addresses).toEqual(new Set([ADDRESS]));
      expect(getRecord()).toMatchObject({ registeredAddress: ADDRESS, addressesToRemove: [] });
    });

    it('lets a removal on its way finish before a new registration starts', async () => {
      const { addresses, phoneRepository, service } = createFixture({
        hasAccepted: true,
        addressesToRemove: [ADDRESS],
      });
      const removal = createPendingCall<void>();
      phoneRepository.unregister.mockReturnValueOnce(removal.answer);

      const retrying = service.retryPendingRemoval();
      const refreshing = service.refreshRegistration();
      await flushPromises();
      expect(phoneRepository.register).not.toHaveBeenCalled();
      removal.settle(ok(undefined));
      await retrying;
      await refreshing;

      expect(addresses).toEqual(new Set([ADDRESS]));
    });
  });
});
