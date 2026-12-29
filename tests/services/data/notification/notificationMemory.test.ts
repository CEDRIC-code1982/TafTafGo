import { err, ok } from 'neverthrow';

import { createNotificationMemory } from '@/services/data/notification';
import type { StorageService } from '@/services/infra/storage';
import { DomainErrorCode } from '@taftafgo/domain/types';

const EMPTY_RECORD = {
  hasAsked: false,
  hasAccepted: false,
  registeredAddress: null,
  addressesToRemove: [],
  isMaybeReceiving: false,
};

/** A device store that keeps its values in memory. */
const createFakeStorage = (values = new Map<string, string>()): StorageService => ({
  readString: (key) => ok(values.get(key) ?? null),
  writeString: (key, value) => {
    values.set(key, value);

    return ok(undefined);
  },
  remove: (key) => {
    values.delete(key);

    return ok(undefined);
  },
});

describe('notificationMemory', () => {
  it('is empty on a new phone', () => {
    const memory = createNotificationMemory({ storageService: createFakeStorage() });

    expect(memory.read()._unsafeUnwrap()).toEqual(EMPTY_RECORD);
  });

  it('gives back what it was given, after a restart too', () => {
    const storageService = createFakeStorage();
    const record = {
      hasAsked: true,
      hasAccepted: true,
      registeredAddress: 'address-2',
      addressesToRemove: ['address-1'],
      isMaybeReceiving: true,
    };

    const written = createNotificationMemory({ storageService }).write(record);

    expect(written.isOk()).toBe(true);
    expect(createNotificationMemory({ storageService }).read()._unsafeUnwrap()).toEqual(record);
  });

  it('keeps a record written before the acceptance was noted, as not accepted', () => {
    const record = {
      hasAsked: true,
      registeredAddress: 'address-2',
      addressesToRemove: ['address-1'],
    };
    const storageService = createFakeStorage(new Map([['record', JSON.stringify(record)]]));

    const read = createNotificationMemory({ storageService }).read();

    expect(read._unsafeUnwrap()).toEqual({
      ...record,
      hasAccepted: false,
      isMaybeReceiving: false,
    });
  });

  it.each([
    ['is not JSON', '{'],
    ['has another shape', '{"hasAsked":"yes"}'],
  ])('starts over when the record %s', (_case, text) => {
    const storageService = createFakeStorage(new Map([['record', text]]));

    const record = createNotificationMemory({ storageService }).read();

    expect(record._unsafeUnwrap()).toEqual(EMPTY_RECORD);
  });

  it('says that the store does not open, rather than calling it empty', () => {
    const failure = err({ message: 'no key' });
    const memory = createNotificationMemory({
      storageService: {
        readString: () => failure,
        writeString: () => failure,
        remove: () => failure,
      },
    });

    expect(memory.read()._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    expect(memory.write(EMPTY_RECORD)._unsafeUnwrapErr()).toEqual({
      code: DomainErrorCode.UNEXPECTED,
    });
  });
});
