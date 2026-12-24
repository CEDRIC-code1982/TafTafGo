import { err } from 'neverthrow';

import { createMemoryStorage } from '../../utils/fakeServices';
import type { StorageService } from '@/services/serviceContainer';
import { createQueryPersister, QUERY_CACHE_BUSTER } from '@/state/persistence/queryPersister';

const aPersistedClient = () => ({
  buster: QUERY_CACHE_BUSTER,
  timestamp: 1_766_300_000_000,
  clientState: { mutations: [], queries: [] },
});

const STORE_ERROR = { message: 'disk full' };

const createFailingStorage = (): StorageService => ({
  readString: () => err(STORE_ERROR),
  writeString: () => err(STORE_ERROR),
  remove: () => err(STORE_ERROR),
});

describe('createQueryPersister', () => {
  beforeEach(() => {
    // The persister writes at most once a second: fake timers flush the pending write.
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('restores the cache it persisted', async () => {
    const persister = createQueryPersister(createMemoryStorage());

    await persister.persistClient(aPersistedClient());
    jest.runAllTimers();

    expect(await persister.restoreClient()).toEqual(aPersistedClient());
  });

  it('restores nothing from an empty store', async () => {
    const persister = createQueryPersister(createMemoryStorage());

    expect(await persister.restoreClient()).toBeUndefined();
  });

  it('restores nothing once the cache is removed', async () => {
    const persister = createQueryPersister(createMemoryStorage());
    await persister.persistClient(aPersistedClient());
    jest.runAllTimers();

    await persister.removeClient();

    expect(await persister.restoreClient()).toBeUndefined();
  });

  it('restores nothing when the store cannot be read', async () => {
    const persister = createQueryPersister(createFailingStorage());

    expect(await persister.restoreClient()).toBeUndefined();
  });

  it('drops the cache without throwing when the store cannot be written', async () => {
    const storage = createFailingStorage();
    const writeString = jest.spyOn(storage, 'writeString');
    const persister = createQueryPersister(storage);

    await persister.persistClient(aPersistedClient());
    jest.runAllTimers();

    expect(writeString).toHaveBeenCalledTimes(1);
  });
});
