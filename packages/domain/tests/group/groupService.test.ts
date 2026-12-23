import { err, errAsync, ok, okAsync } from 'neverthrow';

import { createGroupService } from '../../src/group/groupService';
import {
  GroupErrorCode,
  INVITATION_VALIDITY_DAYS,
  MemberRole,
  type GroupRepository,
} from '../../src/group/types';
import { DomainErrorCode, type DeviceIdentity } from '../../src/shared/types';
import { groupId } from '../fixtures';

const GROUP_ID = groupId('group-1');
const DEVICE_ID = 'device-1';

const createFakeRepository = (): jest.Mocked<GroupRepository> => ({
  create: jest.fn<ReturnType<GroupRepository['create']>, Parameters<GroupRepository['create']>>(
    () =>
      okAsync({
        groupId: GROUP_ID,
        invitation: { code: 'ABCD2345', expiresAt: '2026-12-25T12:00:00Z' },
      }),
  ),
  preview: jest.fn<ReturnType<GroupRepository['preview']>, Parameters<GroupRepository['preview']>>(
    () => okAsync({ name: 'Équipe', memberCount: 2, firstNames: ['Ana', 'Léo'] }),
  ),
  join: jest.fn<ReturnType<GroupRepository['join']>, Parameters<GroupRepository['join']>>(() =>
    okAsync(GROUP_ID),
  ),
  listMine: jest.fn<
    ReturnType<GroupRepository['listMine']>,
    Parameters<GroupRepository['listMine']>
  >(() => okAsync([{ id: GROUP_ID, name: 'Équipe', role: MemberRole.ADMIN, memberCount: 2 }])),
});

const createFakeDeviceIdentity = (): jest.Mocked<DeviceIdentity> => ({
  getDeviceId: jest.fn<
    ReturnType<DeviceIdentity['getDeviceId']>,
    Parameters<DeviceIdentity['getDeviceId']>
  >(() => ok(DEVICE_ID)),
});

const setUp = () => {
  const groupRepository = createFakeRepository();
  const deviceIdentity = createFakeDeviceIdentity();
  const groupService = createGroupService({ groupRepository, deviceIdentity });

  return { groupRepository, deviceIdentity, groupService };
};

describe('groupService', () => {
  describe('createGroup', () => {
    it('creates the group under its trimmed name, with a code valid for a week', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.createGroup('  Équipe  ');

      expect(result._unsafeUnwrap().groupId).toBe(GROUP_ID);
      expect(groupRepository.create).toHaveBeenCalledWith('Équipe', INVITATION_VALIDITY_DAYS);
    });

    it('refuses an empty name without calling the server', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.createGroup('  ');

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.INVALID_GROUP_NAME });
      expect(groupRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('previewGroup', () => {
    it('sends the code in its canonical form, with the id of the device', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.previewGroup('abcd-2345');

      expect(result._unsafeUnwrap().memberCount).toBe(2);
      expect(groupRepository.preview).toHaveBeenCalledWith('ABCD2345', DEVICE_ID);
    });

    it('refuses a malformed code without spending a server attempt', async () => {
      const { groupRepository, deviceIdentity, groupService } = setUp();

      const result = await groupService.previewGroup('nope');

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.INVALID_CODE });
      expect(groupRepository.preview).not.toHaveBeenCalled();
      expect(deviceIdentity.getDeviceId).not.toHaveBeenCalled();
    });

    it('stops when the id of the device cannot be read', async () => {
      const { groupRepository, deviceIdentity, groupService } = setUp();
      deviceIdentity.getDeviceId.mockReturnValueOnce(err({ code: DomainErrorCode.UNEXPECTED }));

      const result = await groupService.previewGroup('ABCD2345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(groupRepository.preview).not.toHaveBeenCalled();
    });
  });

  describe('joinGroup', () => {
    it('joins with the code in its canonical form, with the id of the device', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.joinGroup('abcd 2345');

      expect(result._unsafeUnwrap()).toBe(GROUP_ID);
      expect(groupRepository.join).toHaveBeenCalledWith('ABCD2345', DEVICE_ID);
    });

    it('passes the errors of the server through', async () => {
      const { groupRepository, groupService } = setUp();
      groupRepository.join.mockReturnValueOnce(errAsync({ code: DomainErrorCode.GROUP_FULL }));

      const result = await groupService.joinGroup('ABCD2345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.GROUP_FULL });
    });

    it('refuses a malformed code without spending a server attempt', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.joinGroup('ABCD0000');

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.INVALID_CODE });
      expect(groupRepository.join).not.toHaveBeenCalled();
    });
  });

  describe('listMyGroups', () => {
    it('returns the groups of the signed-in user', async () => {
      const { groupService } = setUp();

      const result = await groupService.listMyGroups();

      expect(result._unsafeUnwrap()).toEqual([
        { id: GROUP_ID, name: 'Équipe', role: MemberRole.ADMIN, memberCount: 2 },
      ]);
    });
  });
});
