import { errAsync, okAsync } from 'neverthrow';

import { createGroupRepository } from '@/services/data/group';
import { SupabaseErrorKind, type SupabaseService } from '@/services/infra/supabase';
import { DomainErrorCode, GroupErrorCode } from '@taftafgo/domain/types';

const GROUP_ID = '3f1c2b9e-8a4d-4c1e-9b2a-5d6e7f8a9b0c';
const DEVICE_ID = '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d';
const CODE = 'ABCD2345';

const createRepositoryAnswering = (data: unknown) => {
  const supabaseService: jest.Mocked<SupabaseService> = {
    callRpc: jest.fn<
      ReturnType<SupabaseService['callRpc']>,
      Parameters<SupabaseService['callRpc']>
    >(() => okAsync(data)),
  };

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
      const supabaseService: SupabaseService = {
        callRpc: () =>
          errAsync({
            kind: SupabaseErrorKind.DATABASE,
            code: 'P0001',
            message: 'PROFILE_REQUIRED',
          }),
      };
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
});
