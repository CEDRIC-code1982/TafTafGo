import { createClient } from '@supabase/supabase-js';
import { getRandomBytes, randomUUID } from 'expo-crypto';
import {
  getExpoPushTokenAsync,
  getPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { getItem, setItem } from 'expo-secure-store';
import { ok, okAsync } from 'neverthrow';
import { Platform } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import { aMonth, aMonthTrip, aMonthTrips, aPastMonth } from '../utils/settlementFixtures';
import { aMoney } from '../utils/tripFixtures';
import { createServiceContainer } from '@/services/serviceContainer';
import {
  Feature,
  NotificationStatus,
  toGroupId,
  toLocalDate,
  toMoney,
  toTripId,
} from '@taftafgo/domain/types';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    rpc: jest.fn(),
    auth: { startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() },
  })),
}));
// The device store loads its native module on import, which Jest does not have.
jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => {
    const values = new Map<string, string>();

    return {
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => values.set(key, value),
      remove: (key: string) => values.delete(key),
    };
  }),
}));
jest.mock('expo-crypto', () => ({ getRandomBytes: jest.fn(), randomUUID: jest.fn() }));
// A phone whose cache holds every folder it is asked about.
const mockDeleteDirectory = jest.fn();
jest.mock('expo-file-system', () => ({
  Directory: class {
    exists = true;
    path: string;

    constructor(...parts: string[]) {
      this.path = parts.join('/');
    }

    delete(): void {
      mockDeleteDirectory(this.path);
    }
  },
  File: class {},
  Paths: { cache: 'cache' },
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  PermissionStatus: { GRANTED: 'granted' },
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'address-1' })),
  getPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'granted', granted: true, canAskAgain: true }),
  ),
  requestPermissionsAsync: jest.fn(() =>
    Promise.resolve({ status: 'granted', granted: true, canAskAgain: true }),
  ),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  setNotificationHandler: jest.fn(),
}));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'after-first-unlock-this-device-only',
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const ENV = {
  supabaseUrl: 'https://example.supabase.co',
  supabasePublishableKey: 'sb_publishable_x',
};

describe('createServiceContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes the domain services and ports to the state layer', () => {
    const services = createServiceContainer({ env: ENV });

    expect(services.tripService.splitCost).toEqual(expect.any(Function));
    expect(services.groupService.joinGroup).toEqual(expect.any(Function));
    expect(services.weekService.listDayPlans).toEqual(expect.any(Function));
    expect(services.notificationService.enable).toEqual(expect.any(Function));
    expect(services.profileService.setFirstName).toEqual(expect.any(Function));
    expect(services.settlementService.declarePayment).toEqual(expect.any(Function));
    expect(services.statementService.createStatement).toEqual(expect.any(Function));
    expect(services.clock.today).toEqual(expect.any(Function));
    expect(services.entitlements.canUse).toEqual(expect.any(Function));
    expect(services.queryCacheStorage.readString).toEqual(expect.any(Function));
  });

  it('builds one Supabase client from the environment, keeping the session', () => {
    createServiceContainer({ env: ENV });

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith(ENV.supabaseUrl, ENV.supabasePublishableKey, {
      auth: expect.objectContaining({ persistSession: true }),
    });
  });

  it('keeps the session in its own encrypted store', () => {
    (getItem as jest.Mock).mockReturnValue('cd'.repeat(16));
    createServiceContainer({ env: ENV });
    const options = (createClient as jest.Mock).mock.calls[0]?.[2] as {
      auth: { storage: { getItem: (key: string) => unknown } };
    };

    options.auth.storage.getItem('session');

    expect(getItem).toHaveBeenCalledWith('session-key', expect.any(Object));
    expect(createMMKV).toHaveBeenCalledWith({
      id: 'encrypted-session',
      encryptionKey: 'cd'.repeat(16),
      encryptionType: 'AES-256',
    });
  });

  it('uses the fake ports it is given, without building a Supabase client', async () => {
    const clock = { today: jest.fn() };
    const entitlements = { canUse: jest.fn() };
    const accountRepository = {
      previewDeletion: jest.fn(() => okAsync([])),
      deleteMine: jest.fn(),
    };
    const authRepository = {
      sendSignInLink: jest.fn(),
      completeSignIn: jest.fn(),
      verifyEmailCode: jest.fn(),
      verifyPassword: jest.fn(),
      getSession: jest.fn(),
      signOut: jest.fn(),
    };
    const groupRepository = {
      create: jest.fn(),
      preview: jest.fn(),
      join: jest.fn(() => okAsync(toGroupId('group-1')._unsafeUnwrap())),
      listMine: jest.fn(),
      findDetails: jest.fn(),
      regenerateInvitation: jest.fn(),
      leave: jest.fn(),
      removeMember: jest.fn(),
    };
    const notificationMemory = { read: jest.fn(), write: jest.fn() };
    const phoneRepository = { register: jest.fn(), unregister: jest.fn() };
    const pushNotifications = {
      getStatus: jest.fn(() => okAsync(NotificationStatus.BLOCKED)),
      requestPermission: jest.fn(),
      getAddress: jest.fn(),
      stopReceiving: jest.fn(),
      clearDisplayed: jest.fn(),
      watchTaps: jest.fn(),
    };
    const profileRepository = {
      findMine: jest.fn(() => okAsync({ firstName: 'Léa' })),
      saveFirstName: jest.fn(),
    };
    const deviceIdentity = { getDeviceId: jest.fn(() => ok('device-1')) };
    const settlementRepository = {
      listOpenMonths: jest.fn(() => okAsync([])),
      listClosedMonths: jest.fn(),
      listPastMonths: jest.fn(),
      getMonthTrips: jest.fn(),
      declarePayment: jest.fn(),
      cancelPayment: jest.fn(),
      confirmPayment: jest.fn(),
      refusePayment: jest.fn(),
    };
    const tripRepository = {
      listBetween: jest.fn(),
      join: jest.fn(() => okAsync(undefined)),
      leave: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      cancel: jest.fn(),
      validate: jest.fn(),
      listCandidates: jest.fn(),
    };
    const weekRepository = {
      getTypicalWeek: jest.fn(() => okAsync([])),
      saveTypicalWeek: jest.fn(),
      listDayPlans: jest.fn(),
      setDayPlan: jest.fn(),
      getTodayPresence: jest.fn(),
    };

    const services = createServiceContainer({
      env: ENV,
      overrides: {
        accountRepository,
        authRepository,
        clock,
        deviceIdentity,
        entitlements,
        groupRepository,
        notificationMemory,
        phoneRepository,
        profileRepository,
        pushNotifications,
        settlementRepository,
        tripRepository,
        weekRepository,
      },
    });
    const departures = await services.accountService.previewDeletion();
    const typicalWeek = await services.weekService.getTypicalWeek();
    const openMonths = await services.settlementService.listOpenMonths();
    const joined = await services.groupService.joinGroup('ABCD2345');
    const profile = await services.profileService.getMyProfile();
    const tripId = toTripId('trip-1')._unsafeUnwrap();
    const priceCents = toMoney(800)._unsafeUnwrap();
    const boarded = await services.tripService.joinTrip(tripId, priceCents);
    const notificationStatus = await services.notificationService.getStatus();

    expect(createClient).not.toHaveBeenCalled();
    expect(notificationStatus._unsafeUnwrap()).toBe(NotificationStatus.BLOCKED);
    expect(services.clock).toBe(clock);
    expect(services.entitlements).toBe(entitlements);
    expect(groupRepository.join).toHaveBeenCalledWith('ABCD2345', 'device-1');
    expect(joined._unsafeUnwrap()).toBe('group-1');
    expect(profile._unsafeUnwrap()).toEqual({ firstName: 'Léa' });
    expect(tripRepository.join).toHaveBeenCalledWith(tripId, priceCents);
    expect(boarded.isOk()).toBe(true);
    expect(departures._unsafeUnwrap()).toEqual([]);
    expect(typicalWeek._unsafeUnwrap()).toEqual([]);
    expect(openMonths._unsafeUnwrap()).toEqual([]);
  });

  it('draws the device id once and keeps it in the keychain', () => {
    (getItem as jest.Mock).mockReturnValue(null);
    (randomUUID as jest.Mock).mockReturnValue('7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d');
    const services = createServiceContainer({
      env: ENV,
      overrides: {
        groupRepository: {
          create: jest.fn(),
          preview: jest.fn(),
          join: jest.fn(),
          listMine: jest.fn(),
          findDetails: jest.fn(),
          regenerateInvitation: jest.fn(),
          leave: jest.fn(),
          removeMember: jest.fn(),
        },
      },
    });

    void services.groupService.previewGroup('ABCD2345');

    expect(setItem).toHaveBeenCalledWith(
      'device-id',
      '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d',
      expect.any(Object),
    );
  });

  describe('statements', () => {
    const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
    const NOVEMBER = aMonth('2026-11-01');

    const createSettlementRepository = () => ({
      listOpenMonths: jest.fn(),
      listClosedMonths: jest.fn(),
      listPastMonths: jest.fn(() => okAsync([aPastMonth()])),
      getMonthTrips: jest.fn(() =>
        okAsync(
          aMonthTrips({
            passengerCents: aMoney(267),
            passengerTripCount: 1,
            driverCents: aMoney(0),
            driverTripCount: 0,
            trips: [aMonthTrip('trip-1')],
          }),
        ),
      ),
      declarePayment: jest.fn(),
      cancelPayment: jest.fn(),
      confirmPayment: jest.fn(),
      refusePayment: jest.fn(),
    });

    it('creates a statement from the ports it is given', async () => {
      const clock = { today: jest.fn(() => toLocalDate('2026-12-30')) };
      const entitlements = { canUse: jest.fn(() => okAsync(true)) };
      const settlementRepository = createSettlementRepository();
      const statementPublisher = {
        publish: jest.fn(() => okAsync(undefined)),
        deleteStatements: jest.fn(() => okAsync(undefined)),
      };
      const services = createServiceContainer({
        env: ENV,
        overrides: { clock, entitlements, settlementRepository, statementPublisher },
      });

      const created = await services.statementService.createStatement({
        groupId: GROUP_ID,
        month: NOVEMBER,
        employeeName: 'Léa Martin',
        employerName: 'Atelier Durand',
        timeZone: 'Europe/Paris',
      });

      expect(created.isOk()).toBe(true);
      expect(entitlements.canUse).toHaveBeenCalledWith(
        { kind: 'group', groupId: GROUP_ID },
        Feature.EMPLOYER_STATEMENT,
      );
      expect(statementPublisher.publish).toHaveBeenCalledTimes(1);
      expect(statementPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          month: NOVEMBER,
          employeeName: 'Léa Martin',
          createdOn: '2026-12-30',
          passengerCents: 267,
        }),
      );
    });

    it('deletes the statements of the phone, those of the printer included', async () => {
      const services = createServiceContainer({ env: ENV });

      const deleted = await services.statementService.deleteStatements();

      expect(deleted.isOk()).toBe(true);
      expect(mockDeleteDirectory.mock.calls).toEqual([['cache/statements'], ['cache/Print']]);
    });
  });

  describe('notifications', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('receives none on an iPhone, and asks the phone nothing', async () => {
      jest.replaceProperty(Platform, 'OS', 'ios');
      const services = createServiceContainer({ env: ENV });

      const status = await services.notificationService.getStatus();

      expect(status._unsafeUnwrap()).toBe(NotificationStatus.UNSUPPORTED);
      expect(setNotificationHandler).not.toHaveBeenCalled();
      expect(getPermissionsAsync).not.toHaveBeenCalled();
    });

    it('registers an Android phone once accepted, with the channels the server writes to', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      const phoneRepository = {
        register: jest.fn(() => okAsync(undefined)),
        unregister: jest.fn(() => okAsync(undefined)),
      };
      (getItem as jest.Mock).mockReturnValue('ef'.repeat(16));
      const services = createServiceContainer({ env: ENV, overrides: { phoneRepository } });

      // The phone allows the notifications by itself, as before Android 13: not a yes yet.
      const refreshed = await services.notificationService.refreshRegistration();

      expect(refreshed.isOk()).toBe(true);
      expect(getExpoPushTokenAsync).not.toHaveBeenCalled();
      expect(phoneRepository.register).not.toHaveBeenCalled();

      const status = await services.notificationService.enable();

      expect(status._unsafeUnwrap()).toBe(NotificationStatus.ENABLED);
      expect(phoneRepository.register).toHaveBeenCalledWith('address-1');
      expect(setNotificationChannelAsync).toHaveBeenCalledWith(
        'trips',
        expect.objectContaining({ name: 'Mes trajets', importance: 6 }),
      );
      expect(setNotificationChannelAsync).toHaveBeenCalledWith(
        'settlements',
        expect.objectContaining({ name: 'Mes remboursements', importance: 5 }),
      );
      expect(createMMKV).toHaveBeenCalledWith({
        id: 'encrypted-notifications',
        encryptionKey: 'ef'.repeat(16),
        encryptionType: 'AES-256',
      });
    });
  });

  it('encrypts the query cache with a key created on first use and kept in the keychain', () => {
    (getItem as jest.Mock).mockReturnValue(null);
    (getRandomBytes as jest.Mock).mockReturnValue(new Uint8Array(16).fill(171));
    const services = createServiceContainer({ env: ENV });

    expect(createMMKV).not.toHaveBeenCalled();

    services.queryCacheStorage.readString('tanstack-query');

    const key = 'ab'.repeat(16);
    expect(getRandomBytes).toHaveBeenCalledWith(16);
    expect(setItem).toHaveBeenCalledWith('query-cache-key', key, expect.any(Object));
    expect(createMMKV).toHaveBeenCalledWith({
      id: 'encrypted-query-cache',
      encryptionKey: key,
      encryptionType: 'AES-256',
    });
  });
});
