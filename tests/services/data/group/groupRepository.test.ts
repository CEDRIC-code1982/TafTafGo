import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createGroupRepository } from '@/services/data/group';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  toGroupId,
  toMemberId,
} from '@taftafgo/domain/types';

const GROUP_ID = '3f1c2b9e-8a4d-4c1e-9b2a-5d6e7f8a9b0c';
const MEMBER_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5e';
const OTHER_MEMBER_ID = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6f';
const DEVICE_ID = '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d';
const CODE = 'ABCD2345';

const createRepositoryAnswering = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, groupRepository: createGroupRepository({ supabaseService }) };
};

describe('groupRepository', () => {
  describe('create', () => {
    it('calls create_group and maps the created group', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([
        { group_id: GROUP_ID, invitation_code: CODE, expires_at: '2026-12-25T12:00:00+00:00' },
      ]);

      const result = await groupRepository.create('Équipe', 7);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('create_group', {
        p_name: 'Équipe',
        p_expires_in_days: 7,
      });
      expect(result._unsafeUnwrap()).toEqual({
        groupId: GROUP_ID,
        invitation: { code: CODE, expiresAt: '2026-12-25T12:00:00+00:00' },
      });
    });

    it('translates a code raised by the server', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message: 'PROFILE_REQUIRED' }),
      );
      const groupRepository = createGroupRepository({ supabaseService });

      const result = await groupRepository.create('Équipe', 7);

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.PROFILE_REQUIRED });
    });

    it.each([
      ['no row', []],
      ['two rows', [{}, {}]],
      ['an id that is not a uuid', [{ group_id: 'x', invitation_code: CODE, expires_at: 'x' }]],
      ['not an array', null],
    ])('reads an answer with %s as unexpected', async (_label, data) => {
      const { groupRepository } = createRepositoryAnswering(data);

      const result = await groupRepository.create('Équipe', 7);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('preview', () => {
    const previewRow = {
      status: 'OK',
      group_name: 'Équipe',
      member_count: 2,
      first_names: ['Ana', 'Léo'],
      retry_after_seconds: 0,
    };

    it('calls preview_group and maps what a valid code shows', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([previewRow]);

      const result = await groupRepository.preview(CODE, DEVICE_ID);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('preview_group', {
        p_code: CODE,
        p_device_id: DEVICE_ID,
      });
      expect(result._unsafeUnwrap()).toEqual({
        name: 'Équipe',
        memberCount: 2,
        firstNames: ['Ana', 'Léo'],
      });
    });

    it('reads a refused code as an invalid code', async () => {
      const { groupRepository } = createRepositoryAnswering([
        {
          status: 'INVALID_CODE',
          group_name: null,
          member_count: null,
          first_names: null,
          retry_after_seconds: null,
        },
      ]);

      const result = await groupRepository.preview(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.INVALID_CODE });
    });

    it('gives the wait before a new attempt after too many failures', async () => {
      const { groupRepository } = createRepositoryAnswering([
        { ...previewRow, status: 'TOO_MANY_ATTEMPTS', group_name: null, retry_after_seconds: 540 },
      ]);

      const result = await groupRepository.preview(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({
        code: GroupErrorCode.TOO_MANY_ATTEMPTS,
        retryAfterSeconds: 540,
      });
    });

    it('reads an accepted code without the group as unexpected', async () => {
      const { groupRepository } = createRepositoryAnswering([{ ...previewRow, first_names: null }]);

      const result = await groupRepository.preview(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('join', () => {
    it('calls join_group and gives the joined group', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([
        { status: 'OK', group_id: GROUP_ID, retry_after_seconds: 0 },
      ]);

      const result = await groupRepository.join(CODE, DEVICE_ID);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('join_group', {
        p_code: CODE,
        p_device_id: DEVICE_ID,
      });
      expect(result._unsafeUnwrap()).toBe(GROUP_ID);
    });

    it('waits no time when the server gives no wait', async () => {
      const { groupRepository } = createRepositoryAnswering([
        { status: 'TOO_MANY_ATTEMPTS', group_id: null, retry_after_seconds: null },
      ]);

      const result = await groupRepository.join(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({
        code: GroupErrorCode.TOO_MANY_ATTEMPTS,
        retryAfterSeconds: 0,
      });
    });

    it('reads an accepted code without a group as unexpected', async () => {
      const { groupRepository } = createRepositoryAnswering([
        { status: 'OK', group_id: null, retry_after_seconds: 0 },
      ]);

      const result = await groupRepository.join(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });

    it('reads a status the app does not know as unexpected', async () => {
      const { groupRepository } = createRepositoryAnswering([
        { status: 'MAYBE', group_id: GROUP_ID, retry_after_seconds: 0 },
      ]);

      const result = await groupRepository.join(CODE, DEVICE_ID);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('listMine', () => {
    it('calls list_my_groups and maps each group with its role', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([
        { group_id: GROUP_ID, group_name: 'Équipe', member_role: 'ADMIN', member_count: 3 },
        { group_id: DEVICE_ID, group_name: 'Atelier', member_role: 'MEMBER', member_count: 2 },
      ]);

      const result = await groupRepository.listMine();

      expect(supabaseService.callRpc).toHaveBeenCalledWith('list_my_groups', {});
      expect(result._unsafeUnwrap()).toEqual([
        { id: GROUP_ID, name: 'Équipe', role: MemberRole.ADMIN, memberCount: 3 },
        { id: DEVICE_ID, name: 'Atelier', role: MemberRole.MEMBER, memberCount: 2 },
      ]);
    });

    it('gives no group when the account belongs to none', async () => {
      const { groupRepository } = createRepositoryAnswering([]);

      const result = await groupRepository.listMine();

      expect(result._unsafeUnwrap()).toEqual([]);
    });

    it.each([
      ['a role the app does not know', 'OWNER', 3],
      ['no member', 'MEMBER', 0],
    ])('reads a group with %s as unexpected', async (_label, role, count) => {
      const { groupRepository } = createRepositoryAnswering([
        { group_id: GROUP_ID, group_name: 'Équipe', member_role: role, member_count: count },
      ]);

      const result = await groupRepository.listMine();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('findDetails', () => {
    const DETAILS_ROW = {
      group_id: GROUP_ID,
      group_name: 'Équipe',
      members: [
        { member_id: MEMBER_ID, first_name: 'Léa', member_role: 'ADMIN', is_me: true },
        { member_id: OTHER_MEMBER_ID, first_name: null, member_role: 'MEMBER', is_me: false },
      ],
      invitation_code: CODE,
      invitation_expires_at: '2026-12-25T12:00:00+00:00',
    };

    it('calls get_group_details and maps the members and the code', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([DETAILS_ROW]);

      const result = await groupRepository.findDetails(toGroupId(GROUP_ID)._unsafeUnwrap());

      expect(supabaseService.callRpc).toHaveBeenCalledWith('get_group_details', {
        p_group_id: GROUP_ID,
      });
      expect(result._unsafeUnwrap()).toEqual({
        id: GROUP_ID,
        name: 'Équipe',
        members: [
          { id: MEMBER_ID, firstName: 'Léa', role: MemberRole.ADMIN, isMe: true },
          { id: OTHER_MEMBER_ID, firstName: null, role: MemberRole.MEMBER, isMe: false },
        ],
        invitation: { code: CODE, expiresAt: '2026-12-25T12:00:00+00:00' },
      });
    });

    it('reads a group without a code', async () => {
      const { groupRepository } = createRepositoryAnswering([
        { ...DETAILS_ROW, invitation_code: null, invitation_expires_at: null },
      ]);

      const result = await groupRepository.findDetails(toGroupId(GROUP_ID)._unsafeUnwrap());

      expect(result._unsafeUnwrap().invitation).toBeNull();
    });

    it.each([
      ['no row, as for a group the user left', []],
      ['no member', [{ ...DETAILS_ROW, members: null }]],
      ['an expiry that is not a date', [{ ...DETAILS_ROW, invitation_expires_at: 'soon' }]],
    ])('reads an answer with %s as unexpected', async (_label, data) => {
      const { groupRepository } = createRepositoryAnswering(data);

      const result = await groupRepository.findDetails(toGroupId(GROUP_ID)._unsafeUnwrap());

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('regenerateInvitation', () => {
    it('calls regenerate_invitation_code and maps the new code', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering([
        { invitation_code: CODE, expires_at: '2026-12-25T12:00:00+00:00' },
      ]);

      const result = await groupRepository.regenerateInvitation(
        toGroupId(GROUP_ID)._unsafeUnwrap(),
        7,
      );

      expect(supabaseService.callRpc).toHaveBeenCalledWith('regenerate_invitation_code', {
        p_group_id: GROUP_ID,
        p_expires_in_days: 7,
      });
      expect(result._unsafeUnwrap()).toEqual({
        code: CODE,
        expiresAt: '2026-12-25T12:00:00+00:00',
      });
    });

    it('translates the refusal made to a member who is not the admin', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message: 'NOT_ADMIN' }),
      );
      const groupRepository = createGroupRepository({ supabaseService });

      const result = await groupRepository.regenerateInvitation(
        toGroupId(GROUP_ID)._unsafeUnwrap(),
        7,
      );

      expect(result._unsafeUnwrapErr()).toEqual({ code: GroupErrorCode.NOT_ADMIN });
    });
  });

  describe('leave', () => {
    const groupId = toGroupId(GROUP_ID)._unsafeUnwrap();

    it.each([null, toMemberId(OTHER_MEMBER_ID)._unsafeUnwrap()])(
      'calls leave_group with %s as replacement',
      async (successorId) => {
        const { supabaseService, groupRepository } = createRepositoryAnswering(null);

        const result = await groupRepository.leave(groupId, successorId);

        expect(supabaseService.callRpc).toHaveBeenCalledWith('leave_group', {
          p_group_id: GROUP_ID,
          p_successor_id: successorId,
        });
        expect(result._unsafeUnwrap()).toBeUndefined();
      },
    );

    it.each([
      ['TRIP_UPCOMING', GroupErrorCode.TRIP_UPCOMING],
      ['TRIP_TO_VALIDATE', GroupErrorCode.TRIP_TO_VALIDATE],
      ['BALANCE_NOT_SETTLED', GroupErrorCode.BALANCE_NOT_SETTLED],
      ['TRANSFER_PENDING', GroupErrorCode.TRANSFER_PENDING],
      ['SUCCESSOR_REQUIRED', GroupErrorCode.SUCCESSOR_REQUIRED],
      ['NOT_ADMIN', GroupErrorCode.NOT_ADMIN],
      ['SUCCESSOR_NOT_FOUND', DomainErrorCode.NOT_FOUND],
      ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
    ])('translates %s', async (message, code) => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
      );

      const result = await createGroupRepository({ supabaseService }).leave(groupId, null);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });

  describe('removeMember', () => {
    const memberId = toMemberId(OTHER_MEMBER_ID)._unsafeUnwrap();

    it('calls remove_member', async () => {
      const { supabaseService, groupRepository } = createRepositoryAnswering(null);

      const result = await groupRepository.removeMember(memberId);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('remove_member', {
        p_member_id: OTHER_MEMBER_ID,
      });
      expect(result._unsafeUnwrap()).toBeUndefined();
    });

    it.each([
      ['MEMBER_NOT_FOUND', DomainErrorCode.NOT_FOUND],
      ['CANNOT_REMOVE_SELF', DomainErrorCode.UNEXPECTED],
    ])('translates %s', async (message, code) => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
      );

      const result = await createGroupRepository({ supabaseService }).removeMember(memberId);

      expect(result._unsafeUnwrapErr().code).toBe(code);
    });
  });
});
