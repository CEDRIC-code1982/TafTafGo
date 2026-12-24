import { err, errAsync, ok, okAsync } from 'neverthrow';

import { createGroupService } from '../../src/group/groupService';
import {
  GroupErrorCode,
  INVITATION_VALIDITY_DAYS,
  MemberRole,
  type GroupRepository,
} from '../../src/group/types';
import { DomainErrorCode, type DeviceIdentity } from '../../src/shared/types';
import { groupId, memberId } from '../fixtures';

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
  findDetails: jest.fn<
    ReturnType<GroupRepository['findDetails']>,
    Parameters<GroupRepository['findDetails']>
  >(() => okAsync({ id: GROUP_ID, name: 'Équipe', members: [], invitation: null })),
  regenerateInvitation: jest.fn<
    ReturnType<GroupRepository['regenerateInvitation']>,
    Parameters<GroupRepository['regenerateInvitation']>
  >(() => okAsync({ code: 'EFGH6789', expiresAt: '2027-01-01T12:00:00Z' })),
  leave: jest.fn<ReturnType<GroupRepository['leave']>, Parameters<GroupRepository['leave']>>(() =>
    okAsync(undefined),
  ),
  removeMember: jest.fn<
    ReturnType<GroupRepository['removeMember']>,
    Parameters<GroupRepository['removeMember']>
  >(() => okAsync(undefined)),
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

  describe('getGroupDetails', () => {
    it('gives the group with its admin first', async () => {
      const { groupRepository, groupService } = setUp();
      const member = {
        id: memberId('member-1'),
        firstName: 'Ana',
        role: MemberRole.MEMBER,
        isMe: false,
      };
      const admin = { ...member, id: memberId('member-2'), role: MemberRole.ADMIN };
      const invitation = { code: 'ABCD2345', expiresAt: '2026-12-25T12:00:00Z' };
      groupRepository.findDetails.mockReturnValueOnce(
        okAsync({ id: GROUP_ID, name: 'Équipe', members: [member, admin], invitation }),
      );

      const result = await groupService.getGroupDetails(GROUP_ID);

      expect(groupRepository.findDetails).toHaveBeenCalledWith(GROUP_ID);
      expect(result._unsafeUnwrap()).toEqual({
        id: GROUP_ID,
        name: 'Équipe',
        members: [admin, member],
        invitation,
      });
    });

    it('passes the error of the repository on', async () => {
      const { groupRepository, groupService } = setUp();
      groupRepository.findDetails.mockReturnValueOnce(errAsync({ code: DomainErrorCode.OFFLINE }));

      const result = await groupService.getGroupDetails(GROUP_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });

  describe('regenerateInvitation', () => {
    it('asks for a code valid for a week', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.regenerateInvitation(GROUP_ID);

      expect(groupRepository.regenerateInvitation).toHaveBeenCalledWith(
        GROUP_ID,
        INVITATION_VALIDITY_DAYS,
      );
      expect(result._unsafeUnwrap()).toEqual({
        code: 'EFGH6789',
        expiresAt: '2027-01-01T12:00:00Z',
      });
    });

    it('passes the refusal of the server on', async () => {
      const { groupRepository, groupService } = setUp();
      groupRepository.regenerateInvitation.mockReturnValueOnce(
        errAsync({ code: GroupErrorCode.NOT_ADMIN }),
      );

      const result = await groupService.regenerateInvitation(GROUP_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.NOT_ADMIN });
    });
  });

  describe('leaveGroup', () => {
    it.each([null, memberId('paul')])('leaves the group with %s as replacement', async (id) => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.leaveGroup(GROUP_ID, id);

      expect(groupRepository.leave).toHaveBeenCalledWith(GROUP_ID, id);
      expect(result.isOk()).toBe(true);
    });

    it('passes the refusal of the server on', async () => {
      const { groupRepository, groupService } = setUp();
      groupRepository.leave.mockReturnValueOnce(errAsync({ code: GroupErrorCode.TRIP_UPCOMING }));

      const result = await groupService.leaveGroup(GROUP_ID, null);

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.TRIP_UPCOMING });
    });
  });

  describe('removeMember', () => {
    it('removes the member', async () => {
      const { groupRepository, groupService } = setUp();

      const result = await groupService.removeMember(memberId('paul'));

      expect(groupRepository.removeMember).toHaveBeenCalledWith(memberId('paul'));
      expect(result.isOk()).toBe(true);
    });

    it('passes the refusal of the server on', async () => {
      const { groupRepository, groupService } = setUp();
      groupRepository.removeMember.mockReturnValueOnce(
        errAsync({ code: GroupErrorCode.TRANSFER_PENDING }),
      );

      const result = await groupService.removeMember(memberId('paul'));

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.TRANSFER_PENDING });
    });
  });
});
