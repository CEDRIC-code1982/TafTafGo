import { z } from 'zod';

import { CodeCheckStatus } from './tables';

// A function that returns a table answers with an array of rows: these ones
// always return exactly one row.

const codeCheckStatusSchema = z.enum([
  CodeCheckStatus.OK,
  CodeCheckStatus.INVALID_CODE,
  CodeCheckStatus.TOO_MANY_ATTEMPTS,
]);

export const createGroupResponseSchema = z.tuple([
  z.object({
    group_id: z.uuid(),
    invitation_code: z.string().min(1),
    expires_at: z.string().min(1),
  }),
]);
export type CreateGroupDto = z.infer<typeof createGroupResponseSchema>[0];

export const previewGroupResponseSchema = z.tuple([
  z.object({
    status: codeCheckStatusSchema,
    group_name: z.string().nullable(),
    member_count: z.int().nonnegative().nullable(),
    first_names: z.array(z.string()).nullable(),
    retry_after_seconds: z.int().nonnegative().nullable(),
  }),
]);
export type PreviewGroupDto = z.infer<typeof previewGroupResponseSchema>[0];

export const joinGroupResponseSchema = z.tuple([
  z.object({
    status: codeCheckStatusSchema,
    group_id: z.uuid().nullable(),
    retry_after_seconds: z.int().nonnegative().nullable(),
  }),
]);
export type JoinGroupDto = z.infer<typeof joinGroupResponseSchema>[0];

// This one returns a row per group, none when the user belongs to no group.
export const listMyGroupsResponseSchema = z.array(
  z.object({
    group_id: z.uuid(),
    group_name: z.string().min(1),
    member_role: z.enum(['ADMIN', 'MEMBER']),
    member_count: z.int().positive(),
  }),
);
export type MyGroupDto = z.infer<typeof listMyGroupsResponseSchema>[number];
